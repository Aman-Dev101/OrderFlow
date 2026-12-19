import express from "express";
import cors from "cors";
import healthRouter from "./routes/health.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/health", healthRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

export default app;