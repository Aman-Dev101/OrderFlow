import app from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/db.js";
import { redis, connectRedis } from "./config/redis.js";
import { producer, connectKafka } from "./config/kafka.js";

await connectRedis();

try {
  await connectKafka();
} catch (err) {
  console.error("Kafka not available:", err.message);
}

const server = app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port}`);
});

const shutdown = async () => {
  console.log("Shutting down...");
  server.close(async () => {
    await pool.end();
    await redis.quit();
    await producer.disconnect().catch(() => {});
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);