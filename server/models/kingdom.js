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

export async function findKingdomByUserId(userId) {
  const result = await pool.query(
    "SELECT * FROM kingdoms WHERE user_id = $1 ORDER BY id",
    [userId]
  );
  return result.rows;
}
