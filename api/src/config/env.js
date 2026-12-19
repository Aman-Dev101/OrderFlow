import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export const env = {
  port: process.env.PORT || process.env.API_PORT || 4000,
  db: process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.POSTGRES_HOST || "127.0.0.1",
        port: Number(process.env.POSTGRES_PORT) || 5432,
        user: process.env.POSTGRES_USER,
        password: process.env.POSTGRES_PASSWORD,
        database: process.env.POSTGRES_DB,
      },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  },
  redis: {
    url: process.env.REDIS_URL,
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT) || 6379,
  },
  kafka: {
    broker: process.env.KAFKA_BROKER || "localhost:9092",
    ssl: process.env.KAFKA_SSL === "true",
    ca: process.env.KAFKA_CA,
    username: process.env.KAFKA_USERNAME,
    password: process.env.KAFKA_PASSWORD,
    mechanism: process.env.KAFKA_SASL_MECHANISM || "scram-sha-512",
  },
};

if (!env.jwt.secret) {
  throw new Error("JWT_SECRET is not set in .env");
}