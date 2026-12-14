import fs from "node:fs";
import { advanceTurn, findKingdomById } from "../models/kingdom.js";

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
    kingdomBuildings.push(buildingId);
  }
}

function runBuildingActions(kingdomBuildings, resources) {
  for (const kingdomBuilding of kingdomBuildings) {
    const buildingId = typeof kingdomBuilding === "string"
      ? kingdomBuilding
      : kingdomBuilding?.id;
    const building = buildingsById.get(buildingId);
    if (!building?.actions) continue;

    for (const action of building.actions) {
      if (action.trigger !== "onAdvanceTurn") continue;

      if (action.type === "giveResource") {
        resources[action.resource] = (resources[action.resource] ?? 0) + action.count;
      } else if (action.type === "craftResource") {
        const canCraft = Object.entries(action.in).every(([resourceId, amount]) =>
          (resources[resourceId] ?? 0) >= amount
        );
        if (!canCraft) continue;

        for (const [resourceId, amount] of Object.entries(action.in)) {
          resources[resourceId] = (resources[resourceId] ?? 0) - amount;
        }
        for (const [resourceId, amount] of Object.entries(action.out)) {
          resources[resourceId] = (resources[resourceId] ?? 0) + amount;
        }
      }
    }
  }
}

function updatePopulation(population) {
  const growthRate = 0.03
  const deathRate = 0.01
  const growth = Math.ceil(population.total * growthRate);
  const decline = Math.floor(population.total * deathRate);
  population.total += growth - decline;
}

export async function submitTurn(kingdomId, userId, actions = {}) {
  const buildingPurchases = actions?.buildingPurchases ?? [];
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
  const buildingsAtTurnStart = [...kingdom.buildings];
  const purchasedBuildings = [...kingdom.buildings];
  const population = { ...kingdom.population };

  purchaseBuildings(buildingPurchases, purchasedBuildings, resources);
  runBuildingActions(buildingsAtTurnStart, resources);
  updatePopulation(population);

  // Keep this as the final turn step so later game rules can run before saving.
  const updatedKingdom = await advanceTurn(kingdomId, userId, {
    resources,
    population,
    buildings: purchasedBuildings,
    turn: kingdom.turn,
  });
  if (!updatedKingdom) {
    throw requestError(409, "The kingdom changed before this turn could be submitted. Refresh and try again.");
  }

  return updatedKingdom;
}
