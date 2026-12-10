import pool from "../db/connection.js";

export async function createKingdom(userId) {
  const result = await pool.query(
    "INSERT INTO kingdoms (user_id) VALUES ($1) RETURNING *",
    [userId]
  );
  return result.rows[0];
}

export async function findKingdomById(id) {
  const result = await pool.query("SELECT * FROM kingdoms WHERE id = $1", [id]);
  return result.rows[0] || null;
}

export async function listKingdomsForUser(userId) {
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

export async function advanceTurn(kingdomId, userId) {
  // TODO: Check that the kingdom belongs to userId before making changes.
  // TODO: Define turn-based resource, population, and event rules before implementing.
  throw new Error("advanceTurn is not implemented yet");
}

export async function listLeaderboard() {
  // TODO: Define kingdom scoring and leaderboard ordering before implementing.
  throw new Error("listLeaderboard is not implemented yet");
}
