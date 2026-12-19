import { Router } from "express";
import { pool } from "../config/db.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "up", uptime: process.uptime() });
  } catch (err) {
     console.error("Health check failed:", err.message);
    res.status(503).json({ status: "error", database: "down" });
  }
});

export default router;