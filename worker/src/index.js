import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { Kafka, logLevel } from "kafkajs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const broker = process.env.KAFKA_BROKER || "localhost:9092";

const kafka = new Kafka({
  clientId: "orderflow-worker",
  brokers: [broker],
  logLevel: logLevel.WARN,
});

const consumer = kafka.consumer({ groupId: "orderflow-worker-group" });

const start = async () => {
  await consumer.connect();
  await consumer.subscribe({ topic: "order-events", fromBeginning: true });
  console.log("Worker listening for order events...");

  await consumer.run({
    eachMessage: async ({ message }) => {
      const event = JSON.parse(message.value.toString());
      console.log("Received event:", event.type, "| order:", event.orderId);
    },
  });
};

start().catch((err) => {
  console.error("Worker failed to start:", err.message);
  process.exit(1);
});