import pool from "../db/connection.js";
import {
  startingBuildings,
  startingPopulation,
  startingResources,
} from "../game/startingKingdom.js";

export async function createKingdom(userId, name = "Untitled kingdom") {
  const result = await pool.query(
    `INSERT INTO kingdoms (user_id, name, resources, buildings, population)
     VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb)
     RETURNING *`,
    [
      userId,
      name,
      JSON.stringify(startingResources),
      JSON.stringify(startingBuildings),
      JSON.stringify(startingPopulation),
    ]
  );
  return result.rows[0];
}

export async function findKingdomById(id, userId) {
  const result = await pool.query(
    "SELECT * FROM kingdoms WHERE id = $1 AND user_id = $2",
    [id, userId]
  );
  return result.rows[0] || null;
}

export async function deleteKingdom(id, userId) {
  const result = await pool.query(
    "DELETE FROM kingdoms WHERE id = $1 AND user_id = $2",
    [id, userId]
  );
  return result.rowCount > 0;
}

export async function findKingdomsByUser(userId) {
  const result = await pool.query(
    "SELECT * FROM kingdoms WHERE user_id = $1 ORDER BY id",
    [userId]
  );
  return result.rows;
}

export async function purchaseBuilding(kingdomId, userId) {
  // TODO: Check that the kingdom belongs to userId before making changes.
  // TODO: Define building costs, purchase limits, and effects before implementing.
  throw new Error("purchaseBuilding is not implemented yet");
}

export async function advanceTurn(kingdomId, userId, updatedState) {
  const result = await pool.query(
    `UPDATE kingdoms
     SET resources = $3::jsonb, population = $4::jsonb, buildings = $5::jsonb, score = $6, turn = turn + 1
     WHERE id = $1 AND user_id = $2 AND active = TRUE AND turn = $7
     RETURNING *`,
    [
      kingdomId,
      userId,
      JSON.stringify(updatedState.resources),
      JSON.stringify(updatedState.population),
      JSON.stringify(updatedState.buildings),
      updatedState.score,
      updatedState.turn,
    ]
  );
  return result.rows[0] || null;
}

export async function listLeaderboard() {
  const result = await pool.query(
    `SELECT kingdoms.id, kingdoms.name, kingdoms.score, kingdoms.turn,
            users.username AS owner,
            COALESCE(kingdoms.population->'total', '0'::jsonb) AS population,
            COALESCE((
              SELECT SUM(value::numeric)
              FROM jsonb_each(kingdoms.buildings)
              WHERE jsonb_typeof(value) = 'number'
            ), 0)::double precision AS "buildingCount"
     FROM kingdoms
     JOIN users ON users.id = kingdoms.user_id
     ORDER BY kingdoms.score DESC, kingdoms.id ASC
     LIMIT 10`
  );
  return result.rows;
}
