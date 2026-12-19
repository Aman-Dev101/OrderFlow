import { Kafka, logLevel } from "kafkajs";
import { env } from "./env.js";

const kafka = new Kafka({
  clientId: "orderflow-api",
  brokers: [env.kafka.broker],
  logLevel: logLevel.WARN,
});

export const producer = kafka.producer();

export const connectKafka = async () => {
  await producer.connect();
  console.log("Kafka producer connected");
};

export const publishEvent = async (topic, key, event) => {
  await producer.send({
    topic,
    messages: [
      {
        key: String(key),
        value: JSON.stringify({ ...event, occurredAt: new Date().toISOString() }),
      },
    ],
  });
};