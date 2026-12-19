import { createClient } from "redis";
import { env } from "./env.js";

export const redis = createClient({
  socket: { host: env.redis.host, port: env.redis.port },
});

redis.on("error", (err) => console.error("Redis error:", err.message));

export const connectRedis = async () => {
  await redis.connect();
  console.log("Redis connected");
};