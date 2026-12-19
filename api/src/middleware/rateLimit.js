import { redis } from "../config/redis.js";

export const rateLimit =
  ({ name, max, windowSeconds }) =>
  async (req, res, next) => {
    const key = `rate:${name}:${req.ip}`;

    try {
      const count = await redis.incr(key);

      if (count === 1) {
        await redis.expire(key, windowSeconds);
      }

      if (count > max) {
        const retryAfter = await redis.ttl(key);
        res.set("Retry-After", String(retryAfter));
        return res.status(429).json({
          error: "Too many requests. Please try again later.",
          retryAfterSeconds: retryAfter,
        });
      }
    } catch (err) {
      // If Redis is down, don't block users
      console.error("Rate limit error:", err.message);
    }

    next();
  };