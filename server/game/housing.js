import fs from "node:fs";

const buildings = JSON.parse(
  fs.readFileSync(new URL("../game_data/buildings.json", import.meta.url), "utf8")
);
const buildingsById = new Map(buildings.map((building) => [building.id, building]));

export function getHousingCapacity(kingdomBuildings = {}) {
  return Object.entries(kingdomBuildings).reduce((capacity, [buildingId, quantity]) => {
    const building = buildingsById.get(buildingId);
    if (building?.type !== "housing" || !Number.isFinite(quantity) || quantity <= 0) return capacity;
    return capacity + (building.capacity ?? 0) * quantity;
  }, 0);
}
