import pg from "pg";
import { env } from "./env.js";

export const pool = new pg.Pool(env.db);

pool.on("error", (err) => {
  console.error("Unexpected Postgres error:", err.message);
});