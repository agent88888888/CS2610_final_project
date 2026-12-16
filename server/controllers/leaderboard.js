import express from "express";
import { listLeaderboard } from "../models/kingdom.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const kingdoms = await listLeaderboard();
    res.json({ kingdoms });
  } catch (err) {
    console.error("Leaderboard error:", err);
    res.status(500).json({ error: "Could not load the leaderboard." });
  }
});

export default router;
