import { Kafka, logLevel } from "kafkajs";
import { env } from "./env.js";

const kafka = new Kafka({
  clientId: "orderflow-api",
  brokers: [env.kafka.broker],
    connectionTimeout: 10000,
  authenticationTimeout: 10000,
  requestTimeout: 30000,
  ssl: env.kafka.ssl
    ? env.kafka.ca
      ? { ca: [env.kafka.ca.replace(/\\n/g, "\n")] }
      : true
    : false,
  sasl: env.kafka.username
    ? {
        mechanism: env.kafka.mechanism,
        username: env.kafka.username,
        password: env.kafka.password,
      }
    : undefined,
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