import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { publishEvent } from "../config/kafka.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(50),
});

const statusSchema = z.object({
  status: z.enum(["placed", "preparing", "out_for_delivery", "delivered", "cancelled"]),
});

// Place an order (logged-in users)
router.post("/", authenticate, async (req, res, next) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Validation failed", details: parsed.error.issues });
  }

  const { items } = parsed.data;
  const ids = [...new Set(items.map((i) => i.menuItemId))];
  const client = await pool.connect();

  try {
    // Prices come from the database, never from the customer
    const { rows: menuRows } = await client.query(
      `SELECT id, price::float AS price FROM menu_items
       WHERE id = ANY($1) AND is_available = TRUE`,
      [ids]
    );
    const menuById = new Map(menuRows.map((m) => [m.id, m]));

    if (menuById.size !== ids.length) {
      return res.status(400).json({ error: "One or more items are unavailable" });
    }

    const total =
      Math.round(
        items.reduce((sum, i) => sum + menuById.get(i.menuItemId).price * i.quantity, 0) * 100
      ) / 100;

    await client.query("BEGIN");
    const { rows } = await client.query(
      `INSERT INTO orders (user_id, total) VALUES ($1, $2)
       RETURNING id, status, total::float AS total, created_at`,
      [req.user.id, total]
    );
    const order = rows[0];

    for (const i of items) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [order.id, i.menuItemId, i.quantity, menuById.get(i.menuItemId).price]
      );
    }
    await client.query("COMMIT");

    // Tell Kafka. If Kafka is down, the order is still saved.
    try {
      await publishEvent("order-events", order.id, {
        type: "order_placed",
        orderId: order.id,
        userId: req.user.id,
        total: order.total,
        items,
      });
    } catch (err) {
      console.error("Kafka publish failed:", err.message);
    }

    res.status(201).json({ order: { ...order, items } });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// My orders
router.get("/my", authenticate, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, status, total::float AS total, created_at
       FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ orders: rows });
  } catch (err) {
    next(err);
  }
});

// Admin: see all orders
router.get("/all", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.user_id, u.name AS customer, o.status,
              o.total::float AS total, o.created_at
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );
    res.json({ orders: rows });
  } catch (err) {
    next(err);
  }
});

// Admin: change an order's status
router.patch("/:id/status", authenticate, requireRole("admin"), async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Validation failed", details: parsed.error.issues });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE orders SET status = $1 WHERE id = $2
       RETURNING id, user_id, status, total::float AS total`,
      [parsed.data.status, id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Order not found" });
    const order = rows[0];

    try {
      await publishEvent("order-events", order.id, {
        type: "order_status_changed",
        orderId: order.id,
        userId: order.user_id,
        status: order.status,
      });
    } catch (err) {
      console.error("Kafka publish failed:", err.message);
    }

    res.json({ order: { id: order.id, status: order.status, total: order.total } });
  } catch (err) {
    next(err);
  }
});

export default router;