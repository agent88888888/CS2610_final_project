import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  createKingdom,
  deleteKingdom,
  findKingdomById,
  findKingdomsByUser,
} from "../models/kingdom.js";
import { submitTurn } from "../game/turn.js";
import { getHousingCapacity } from "../game/housing.js";

function withHousingCapacity(kingdom) {
  return { ...kingdom, housingCapacity: getHousingCapacity(kingdom.buildings) };
}

const router = express.Router();

router.use(requireAuth);

router.param("id", (req, res, next, value) => {
  const id = Number(value);
  if (!/^[1-9][0-9]*$/.test(value) || id > 2147483647) {
    return res.status(400).json({ error: "Invalid kingdom ID." });
  }
  next();
});

// GET /api/kingdoms
router.get("/", async (req, res, next) => {
  try {
    const kingdoms = await findKingdomsByUser(req.user.id);
    res.json({ kingdoms: kingdoms.map(withHousingCapacity) });
  } catch (err) {
    next(err);
  }
});

// POST /api/kingdoms
router.post("/", async (req, res, next) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 80 || name.includes("\0")) {
    return res.status(400).json({ error: "Kingdom name must be 1–80 characters and contain no null characters." });
  }

  try {
    const kingdom = await createKingdom(req.user.id, name);
    res.location(`/api/kingdoms/${kingdom.id}`).status(201).json({ kingdom: withHousingCapacity(kingdom) });
  } catch (err) {
    next(err);
  }
});

// POST /api/kingdoms/:id/advance-turn
router.post("/:id/advance-turn", async (req, res, next) => {
  try {
    const kingdom = await submitTurn(req.params.id, req.user.id, req.body);
    if (!kingdom) return res.status(404).json({ error: "Kingdom not found." });
    res.json({ kingdom: withHousingCapacity(kingdom) });
  } catch (err) {
    next(err);
  }
});

// GET /api/kingdoms/:id
router.get("/:id", async (req, res, next) => {
  try {
    const kingdom = await findKingdomById(req.params.id, req.user.id);
    if (!kingdom) return res.status(404).json({ error: "Kingdom not found." });
    res.json({ kingdom: withHousingCapacity(kingdom) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/kingdoms/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await deleteKingdom(req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: "Kingdom not found." });
    res.sendStatus(204);
  } catch (err) {
    next(err);
  }
});

router.use((err, req, res, next) => {
  console.error("Kingdom API error:", err);
  res.status(err.status || 500).json({ error: err.status ? err.message : "Server error." });
});

export default router;
