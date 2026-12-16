import fs from "node:fs";
import { advanceTurn, findKingdomById } from "../models/kingdom.js";
import { getHousingCapacity } from "./housing.js";

const totalTurns = 200;
const buildings = JSON.parse(
  fs.readFileSync(new URL("../game_data/buildings.json", import.meta.url), "utf8")
);
const buildingsById = new Map(buildings.map((building) => [building.id, building]));

function requestError(status, message) {
  return Object.assign(new Error(message), { status });
}

function purchaseBuildings(buildingPurchases, kingdomBuildings, resources) {
  for (const buildingId of buildingPurchases) {
    const building = buildingsById.get(buildingId);
    if (!building || !building.cost || !Object.keys(building.cost).length) {
      throw requestError(400, `Building '${buildingId}' cannot be purchased.`);
    }

    for (const [resourceId, amount] of Object.entries(building.cost)) {
      const available = resources[resourceId] ?? 0;
      if (!Number.isFinite(available) || available < amount) {
        throw requestError(409, `Not enough ${resourceId} to purchase ${building.name}.`);
      }
    }

    for (const [resourceId, amount] of Object.entries(building.cost)) {
      resources[resourceId] = (resources[resourceId] ?? 0) - amount;
    }
    kingdomBuildings[buildingId] = (kingdomBuildings[buildingId] ?? 0) + 1;
  }
}

function updateWorkerAssignments(population, workerAssignments, kingdomBuildings) {
  if (!workerAssignments || typeof workerAssignments !== "object" || Array.isArray(workerAssignments)) {
    throw requestError(400, "Worker assignments must be an object keyed by building ID.");
  }

  const buildingCounts = kingdomBuildings;

  const workerBuildingIds = buildings.filter(({ actions }) => actions).map(({ id }) => id);
  for (const buildingId of workerBuildingIds) delete population[buildingId];

  const assignments = [];
  let assignedWorkers = 0;
  for (const [buildingId, count] of Object.entries(workerAssignments)) {
    const building = buildingsById.get(buildingId);
    const quantity = buildingCounts[buildingId] ?? 0;
    if (!building?.actions || quantity === 0) {
      throw requestError(400, `Workers cannot be assigned to '${buildingId}'.`);
    }
    if (!Number.isInteger(count) || count < 0 || count > building.maxWorkers * quantity) {
      throw requestError(400, `Invalid worker count for ${building.name}.`);
    }
    assignments.push([buildingId, count]);
    assignedWorkers += count;
  }

  const children = Number.isInteger(population.children) ? population.children : 0;
  const adultPopulation = Math.max(0, (Number.isInteger(population.total) ? population.total : 0) - children);
  if (assignedWorkers > adultPopulation) {
    throw requestError(409, "There are not enough adult citizens for these worker assignments.");
  }

  for (const [buildingId, count] of assignments) {
    if (count > 0) population[buildingId] = count;
  }
  population.available = adultPopulation - assignedWorkers;
  if (population.available === 0) delete population.available;
}

function runBuildingActions(kingdomBuildings, population, resources) {
  for (const [buildingId, quantity] of Object.entries(kingdomBuildings)) {
    const building = buildingsById.get(buildingId);
    if (!building?.actions) continue;

    const workers = population[buildingId] ?? 0;
    if (workers <= 0) continue;

    for (const action of building.actions) {
      if (action.trigger !== "onAdvanceTurn") continue;

      if (action.type === "giveResource") {
        const amount = Math.floor(action.count * workers);
        resources[action.resource] = (resources[action.resource] ?? 0) + amount;
      } else if (action.type === "craftResource") {
        const inputs = Object.fromEntries(Object.entries(action.in).map(([resourceId, amount]) =>
          [resourceId, Math.floor(amount * workers)]
        ));
        const canCraft = Object.entries(inputs).every(([resourceId, amount]) =>
          (resources[resourceId] ?? 0) >= amount
        );
        if (!canCraft) continue;

        for (const [resourceId, amount] of Object.entries(inputs)) {
          resources[resourceId] = (resources[resourceId] ?? 0) - amount;
        }
        for (const [resourceId, amount] of Object.entries(action.out)) {
          resources[resourceId] = (resources[resourceId] ?? 0) + Math.floor(amount * workers);
        }
      }
    }
  }
}

function removeRandomCitizens(population, categories, count) {
  const eligible = categories.reduce((total, category) => total + population[category], 0);
  const deaths = Math.min(count, eligible);
  for (let death = 0; death < deaths; death += 1) {
    let selectedPerson = Math.floor(Math.random() * (eligible - death));
    for (const category of categories) {
      const people = population[category];
      if (selectedPerson < people) {
        population[category] -= 1;
        break;
      }
      selectedPerson -= people;
    }
  }
}

function updatePopulation(population, kingdomBuildings, resources) {
  const growthRate = 0.03;
  const deathRate = 0.01;
  const workingAge = 12;
  const metadataKeys = new Set(["total", "agingRemainder"]);
  const countCitizens = () => Object.entries(population).reduce((total, [key, count]) => {
    if (metadataKeys.has(key) || !Number.isFinite(count) || count <= 0) return total;
    return total + count;
  }, 0);

  // Migrate older records that only stored a total into the available category.
  if (countCitizens() === 0 && Number.isFinite(population.total) && population.total > 0) {
    population.available = population.total;
  }
  population.available ??= 0;
  population.children ??= 0;
  population.agingRemainder = Number.isFinite(population.agingRemainder)
    ? population.agingRemainder
    : 0;

  const populationAtTurnStart = countCitizens();
  const housingCapacity = getHousingCapacity(kingdomBuildings);

  const citizenCategories = Object.keys(population).filter((category) =>
    !metadataKeys.has(category)
      && Number.isInteger(population[category]) && population[category] > 0
  );
  const adultCategories = citizenCategories.filter((category) => category !== "children");
  removeRandomCitizens(population, adultCategories, Math.floor(populationAtTurnStart * deathRate));

  // Feed everyone still alive after natural deaths and before births.
  const peopleToFeed = countCitizens();
  const food = resources.food ?? 0;
  const fed = Math.min(peopleToFeed, Math.max(0, Math.floor(food)));
  const starvationDeaths = peopleToFeed - fed;
  resources.food = Math.max(0, food - fed);
  removeRandomCitizens(population, citizenCategories, starvationDeaths);

  for (const category of adultCategories) {
    if (population[category] === 0) delete population[category];
  }

  // Deaths free housing before births are added, so new children can replace them.
  const populationAfterDeaths = countCitizens();
  const availableHousing = Math.max(0, housingCapacity - populationAfterDeaths);
  population.children += Math.min(
    Math.ceil((populationAtTurnStart - starvationDeaths) * growthRate),
    availableHousing
  );

  const exactNewAdults = population.children / workingAge + population.agingRemainder;
  const newAdults = Math.floor(exactNewAdults);
  population.agingRemainder = exactNewAdults - newAdults;
  population.children -= newAdults;
  if (population.children === 0) delete population.children;
  population.available = (population.available ?? 0) + newAdults;

  population.total = countCitizens();
}

function calculateScore(population, kingdomBuildings) {
  const people = Number.isFinite(population.total) ? population.total : 0;
  const buildingCount = Object.values(kingdomBuildings).reduce((total, quantity) =>
    total + (Number.isFinite(quantity) && quantity > 0 ? quantity : 0), 0
  );
  return people + buildingCount;
}

export async function submitTurn(kingdomId, userId, actions = {}) {
  const buildingPurchases = actions?.buildingPurchases ?? [];
  const workerAssignments = actions?.workerAssignments ?? {};
  if (!Array.isArray(buildingPurchases)
    || !buildingPurchases.every((id) => typeof id === "string")) {
    throw requestError(400, "Building purchases must be an array of building IDs.");
  }

  const kingdom = await findKingdomById(kingdomId, userId);
  if (!kingdom) return null;
  if (!kingdom.active || kingdom.turn >= totalTurns) {
    throw requestError(409, "This kingdom cannot advance any further.");
  }

  const resources = { ...kingdom.resources };
  const buildingsAtTurnStart = { ...kingdom.buildings };
  const purchasedBuildings = { ...kingdom.buildings };
  const population = { ...kingdom.population };

  purchaseBuildings(buildingPurchases, purchasedBuildings, resources);
  updateWorkerAssignments(population, workerAssignments, purchasedBuildings);
  runBuildingActions(buildingsAtTurnStart, population, resources);
  updatePopulation(population, purchasedBuildings, resources);
  const score = calculateScore(population, purchasedBuildings);

  // Keep this as the final turn step so later game rules can run before saving.
  const updatedKingdom = await advanceTurn(kingdomId, userId, {
    resources,
    population,
    buildings: purchasedBuildings,
    score,
    turn: kingdom.turn,
  });
  if (!updatedKingdom) {
    throw requestError(409, "The kingdom changed before this turn could be submitted. Refresh and try again.");
  }

  return updatedKingdom;
}
