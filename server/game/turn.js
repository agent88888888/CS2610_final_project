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

function payBuildingCost(resources, cost, action) {
  for (const [resourceId, amount] of Object.entries(cost)) {
    const available = resources[resourceId] ?? 0;
    if (!Number.isFinite(available) || available < amount) {
      throw requestError(409, `Not enough ${resourceId} to ${action}.`);
    }
  }
  for (const [resourceId, amount] of Object.entries(cost)) {
    resources[resourceId] = (resources[resourceId] ?? 0) - amount;
  }
}

function purchaseBuildings(buildingPurchases, kingdomBuildings, resources) {
  let constructionWorkers = 0;
  for (const buildingId of buildingPurchases) {
    const building = buildingsById.get(buildingId);
    if (!building || !building.cost || !Object.keys(building.cost).length) {
      throw requestError(400, `Building '${buildingId}' cannot be purchased.`);
    }

    payBuildingCost(resources, building.cost, `purchase ${building.name}`);
    kingdomBuildings[buildingId] = (kingdomBuildings[buildingId] ?? 0) + 1;
    constructionWorkers += building.constructionWorkers ?? 2;
  }
  return constructionWorkers;
}

function applyBuildingUpgrades(upgrades, buildingsAtTurnStart, kingdomBuildings, resources) {
  const eligibleBuildings = { ...buildingsAtTurnStart };
  let constructionWorkers = 0;
  for (const { buildingId, becomes } of upgrades) {
    const building = buildingsById.get(buildingId);
    const target = buildingsById.get(becomes);
    const upgrade = building?.upgrades?.find((option) => option.becomes === becomes);
    if (!upgrade || !target || buildingId === becomes) {
      throw requestError(400, `Invalid upgrade from '${buildingId}' to '${becomes}'.`);
    }
    if (!(eligibleBuildings[buildingId] > 0)) {
      throw requestError(409, `No ${building.name} available to upgrade.`);
    }
    payBuildingCost(resources, upgrade.cost, `upgrade ${building.name}`);
    eligibleBuildings[buildingId] -= 1;
    kingdomBuildings[buildingId] -= 1;
    if (kingdomBuildings[buildingId] === 0) delete kingdomBuildings[buildingId];
    kingdomBuildings[becomes] = (kingdomBuildings[becomes] ?? 0) + 1;
    constructionWorkers += upgrade.constructionWorkers ?? 3;
  }
  return constructionWorkers;
}

function moveUpgradedWorkers(upgrades, kingdomBuildings, population) {
  for (const { buildingId, becomes } of upgrades) {
    const source = buildingsById.get(buildingId);
    if (!source.actions) continue;
    const target = buildingsById.get(becomes);
    const remainingCapacity = (kingdomBuildings[buildingId] ?? 0) * source.maxWorkers;
    const overflow = (population[buildingId] ?? 0) - remainingCapacity;
    if (overflow <= 0) continue;

    const targetWorkers = population[becomes] ?? 0;
    const targetCapacity = target.actions ? kingdomBuildings[becomes] * target.maxWorkers : 0;
    const moved = Math.min(overflow, Math.max(0, targetCapacity - targetWorkers));
    if (remainingCapacity > 0) population[buildingId] = remainingCapacity;
    else delete population[buildingId];
    if (moved > 0) population[becomes] = targetWorkers + moved;
    if (moved < overflow) population.available = (population.available ?? 0) + overflow - moved;
  }
}

function updateWorkerAssignments(population, workerAssignments, kingdomBuildings, constructionWorkers) {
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
  if (assignedWorkers + constructionWorkers > adultPopulation) {
    throw requestError(409, "There are not enough unassigned adult citizens for these construction and upgrade plans.");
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
  const children = population.children ?? 0;
  const adults = population.total - children;
  let score = children * 2 + adults * 3;
  for (const [buildingId, quantity] of Object.entries(kingdomBuildings)) {
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    const building = buildingsById.get(buildingId);
    score += quantity * (building?.scorePoints ?? 0);
  }
  return score;
}

export async function submitTurn(kingdomId, userId, actions = {}) {
  const buildingPurchases = actions?.buildingPurchases ?? [];
  const buildingUpgrades = actions?.buildingUpgrades === undefined ? [] : actions.buildingUpgrades;
  const workerAssignments = actions?.workerAssignments ?? {};
  if (!Array.isArray(buildingPurchases)
    || !buildingPurchases.every((id) => typeof id === "string")) {
    throw requestError(400, "Building purchases must be an array of building IDs.");
  }
  if (!Array.isArray(buildingUpgrades) || !buildingUpgrades.every((upgrade) =>
    typeof upgrade?.buildingId === "string" && typeof upgrade.becomes === "string"
  )) {
    throw requestError(400, "Building upgrades must be an array of buildingId and becomes pairs.");
  }

  const kingdom = await findKingdomById(kingdomId, userId);
  if (!kingdom) return null;
  if (!kingdom.active || kingdom.turn >= totalTurns) {
    throw requestError(409, "This kingdom cannot advance any further.");
  }

  const resources = { ...kingdom.resources };
  const buildingsAtTurnStart = { ...kingdom.buildings };
  const nextBuildings = { ...kingdom.buildings };
  const population = { ...kingdom.population };

  const buildWorkers = purchaseBuildings(buildingPurchases, nextBuildings, resources);
  const staffingBuildings = { ...nextBuildings };
  const upgradeWorkers = applyBuildingUpgrades(buildingUpgrades, buildingsAtTurnStart, nextBuildings, resources);
  updateWorkerAssignments(population, workerAssignments, staffingBuildings, buildWorkers + upgradeWorkers);
  runBuildingActions(buildingsAtTurnStart, population, resources);
  moveUpgradedWorkers(buildingUpgrades, nextBuildings, population);
  updatePopulation(population, nextBuildings, resources);
  const score = calculateScore(population, nextBuildings);

  // Keep this as the final turn step so later game rules can run before saving.
  const updatedKingdom = await advanceTurn(kingdomId, userId, {
    resources,
    population,
    buildings: nextBuildings,
    score,
    turn: kingdom.turn,
  });
  if (!updatedKingdom) {
    throw requestError(409, "The kingdom changed before this turn could be submitted. Refresh and try again.");
  }

  return updatedKingdom;
}
