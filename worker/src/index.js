import dotenv from "dotenv";
import path from "path";
import http from "http";
import { fileURLToPath } from "url";
import { Kafka, logLevel } from "kafkajs";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const broker = process.env.KAFKA_BROKER || "localhost:9092";
const port = Number(process.env.PORT || process.env.WORKER_PORT) || 5000;
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  console.error("JWT_SECRET is not set in .env");
  process.exit(1);
}

// ---------- Live connection (Socket.IO) ----------
const httpServer = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("worker ok");
});
const io = new Server(httpServer, {
  cors: { origin: process.env.CLIENT_URL || "http://localhost:5173" },
});

// Check the token before letting anyone connect
io.use((socket, next) => {
  try {
    const payload = jwt.verify(socket.handshake.auth?.token, jwtSecret);
    socket.data.userId = Number(payload.sub);
    socket.data.role = payload.role;
    next();
  } catch {
    next(new Error("Authentication failed"));
  }
});

io.on("connection", (socket) => {
  // Each user gets a private room; admins also join the admins room
  socket.join(`user:${socket.data.userId}`);
  if (socket.data.role === "admin") socket.join("admins");
  console.log(`Client connected: user ${socket.data.userId} (${socket.data.role})`);

  socket.on("disconnect", () => {
    console.log(`Client disconnected: user ${socket.data.userId}`);
  });
});

httpServer.listen(port, () => {
  console.log(`Live updates running on port ${port}`);
});

// ---------- Kafka consumer ----------
const kafka = new Kafka({
  clientId: "orderflow-worker",
  brokers: [broker],
    connectionTimeout: 10000,
  authenticationTimeout: 10000,
  requestTimeout: 30000,
  ssl:
    process.env.KAFKA_SSL === "true"
      ? process.env.KAFKA_CA
        ? { ca: [process.env.KAFKA_CA.replace(/\\n/g, "\n")] }
        : true
      : false,
  sasl: process.env.KAFKA_USERNAME
    ? {
        mechanism: process.env.KAFKA_SASL_MECHANISM || "scram-sha-512",
        username: process.env.KAFKA_USERNAME,
        password: process.env.KAFKA_PASSWORD,
      }
    : undefined,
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
      console.log("Received event:", event.type, "| order:", event.orderId, "| user:", event.userId);

      if (event.type === "order_placed") {
        // Tell the customer who placed it
        io.to(`user:${event.userId}`).emit("order_update", {
          orderId: event.orderId,
          status: "placed",
          total: event.total,
        });
        // Tell all admins there is a new order
        io.to("admins").emit("new_order", {
          orderId: event.orderId,
          total: event.total,
        });
      }

      if (event.type === "order_status_changed") {
        io.to(`user:${event.userId}`).emit("order_update", {
          orderId: event.orderId,
          status: event.status,
        });
      }
    },
  });
};

start().catch((err) => {
  console.error("Worker failed to start:", err.message);
  process.exit(1);
});