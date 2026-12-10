import pool from "../db/connection.js";

export async function createKingdom(userId) {
  const result = await pool.query(
    "INSERT INTO kingdoms (user_id) VALUES ($1) RETURNING *",
    [userId]
  );
  return result.rows[0];
}
