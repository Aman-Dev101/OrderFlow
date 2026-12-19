import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { redis } from "../config/redis.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

const CACHE_KEY = "menu:all";
const CACHE_TTL_SECONDS = 60;

const COLUMNS =
  "id, name, description, price::float AS price, category, is_available";

const menuSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  price: z.number().min(0),
  category: z.string().trim().min(2).max(50),
  is_available: z.boolean().optional(),
});

const clearCache = async () => {
  try {
    await redis.del(CACHE_KEY);
  } catch (err) {
    console.error("Cache clear failed:", err.message);
  }
};

// Anyone can view the menu
router.get("/", async (req, res, next) => {
  try {
    try {
      const cached = await redis.get(CACHE_KEY);
      if (cached) {
        return res.json({ source: "cache", items: JSON.parse(cached) });
      }
    } catch (err) {
      console.error("Cache read failed:", err.message);
    }

    const { rows } = await pool.query(
      `SELECT ${COLUMNS} FROM menu_items ORDER BY category, name`
    );

    try {
      await redis.set(CACHE_KEY, JSON.stringify(rows), {
        EX: CACHE_TTL_SECONDS,
      });
    } catch (err) {
      console.error("Cache write failed:", err.message);
    }

    res.json({ source: "database", items: rows });
  } catch (err) {
    next(err);
  }
});

// Admin only: create
router.post("/", authenticate, requireRole("admin"), async (req, res, next) => {
  const parsed = menuSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
  }
  const { name, description, price, category, is_available = true } = parsed.data;

  try {
    const { rows } = await pool.query(
      `INSERT INTO menu_items (name, description, price, category, is_available)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
      [name, description ?? null, price, category, is_available]
    );
    await clearCache();
    res.status(201).json({ item: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin only: update
router.put("/:id", authenticate, requireRole("admin"), async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = menuSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", details: parsed.error.issues });
  }
  const { name, description, price, category, is_available = true } = parsed.data;

  try {
    const { rows } = await pool.query(
      `UPDATE menu_items
       SET name=$1, description=$2, price=$3, category=$4, is_available=$5
       WHERE id=$6 RETURNING ${COLUMNS}`,
      [name, description ?? null, price, category, is_available, id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Item not found" });
    await clearCache();
    res.json({ item: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Admin only: delete
router.delete("/:id", authenticate, requireRole("admin"), async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });

  try {
    const { rowCount } = await pool.query("DELETE FROM menu_items WHERE id=$1", [id]);
    if (!rowCount) return res.status(404).json({ error: "Item not found" });
    await clearCache();
    res.json({ message: "Item deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;