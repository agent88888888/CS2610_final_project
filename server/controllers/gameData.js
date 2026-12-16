import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const buildingsPath = path.join(__dirname, "../game_data/buildings.json");
const buildingTypes = new Set(["source", "housing", "factory"]);

function isAmountMap(value) {
  return value !== null
    && typeof value === "object"
    && !Array.isArray(value)
    && Object.values(value).every((amount) => Number.isFinite(amount) && amount >= 0);
}

function isValidCrewSize(value) {
  return value === undefined || (Number.isSafeInteger(value) && value > 0);
}

function isValidBuilding(building) {
  if (!building || typeof building !== "object" || Array.isArray(building)) return false;
  if (typeof building.id !== "string" || !/^[a-z0-9_]+$/.test(building.id)) return false;
  if (!buildingTypes.has(building.type)) return false;
  if (typeof building.name !== "string" || !building.name.trim()) return false;
  if (typeof building.description !== "string" || !isAmountMap(building.cost)) return false;
  if (!isValidCrewSize(building.constructionWorkers)) return false;
  if (building.scorePoints !== undefined
    && (!Number.isSafeInteger(building.scorePoints) || building.scorePoints < 0)) return false;

  for (const field of ["minWorkers", "maxWorkers", "capacity"]) {
    if (building[field] !== undefined && (!Number.isFinite(building[field]) || building[field] < 0)) {
      return false;
    }
  }

  if (building.actions !== undefined) {
    if (!Array.isArray(building.actions) || !building.actions.every((action) => {
      if (!action || typeof action !== "object" || typeof action.trigger !== "string") return false;
      if (action.type === "giveResource") {
        return typeof action.resource === "string" && Number.isFinite(action.count) && action.count >= 0;
      }
      if (action.type === "craftResource") {
        return isAmountMap(action.in) && isAmountMap(action.out);
      }
      return false;
    })) return false;
  }

  if (building.upgrades !== undefined) {
    if (!Array.isArray(building.upgrades) || !building.upgrades.every((upgrade) =>
      upgrade
      && typeof upgrade.becomes === "string"
      && isAmountMap(upgrade.cost)
      && isValidCrewSize(upgrade.constructionWorkers)
    )) return false;
  }

  return true;
}

// POST /api/game-data/buildings
// Appends a building definition to the local game data file.
router.post("/buildings", (req, res) => {
  const building = req.body;
  if (!isValidBuilding(building)) {
    return res.status(400).json({ error: "Building data is invalid." });
  }

  try {
    const buildings = JSON.parse(fs.readFileSync(buildingsPath, "utf8"));
    if (!Array.isArray(buildings)) {
      return res.status(500).json({ error: "Building data file must contain an array." });
    }
    if (buildings.some((existing) => existing.id === building.id)) {
      return res.status(409).json({ error: "A building with that ID already exists." });
    }

    buildings.push(building);
    fs.writeFileSync(buildingsPath, `${JSON.stringify(buildings, null, 2)}\n`);
    return res.status(201).json({ message: "Building saved.", building });
  } catch (error) {
    console.error("Building data save error:", error);
    return res.status(500).json({ error: "Could not save building data." });
  }
});

export default router;
