import { test, before, beforeEach, afterEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/config/db.js";
import { redis, connectRedis } from "../src/config/redis.js";

const email = `autotest_${Date.now()}@example.com`;
const password = "password123";
let token;

// Rate limit counters are cleared so tests don't block each other
const clearRateLimits = async () => {
  const keys = await redis.keys("rate:*");
  if (keys.length) await redis.del(keys);
};

before(async () => {
  await connectRedis();
});
beforeEach(clearRateLimits);
afterEach(clearRateLimits);

after(async () => {
  await pool.query("DELETE FROM users WHERE email LIKE 'autotest%@example.com'");
  await clearRateLimits();
  await pool.end();
  await redis.quit();
});

test("health check reports the database is up", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.database, "up");
});

test("register rejects a short password", async () => {
  const res = await request(app)
    .post("/auth/register")
    .send({ name: "Auto Test", email, password: "123" });
  assert.equal(res.status, 400);
});

test("register creates a customer and returns a token", async () => {
  const res = await request(app)
    .post("/auth/register")
    .send({ name: "Auto Test", email, password });
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.role, "customer");
  assert.equal(res.body.user.password_hash, undefined);
});

test("password is stored as a bcrypt hash, not plain text", async () => {
  const { rows } = await pool.query(
    "SELECT password_hash FROM users WHERE email = $1",
    [email]
  );
  assert.notEqual(rows[0].password_hash, password);
  assert.match(rows[0].password_hash, /^\$2[aby]\$10\$/);
});

test("registering the same email twice is rejected", async () => {
  const res = await request(app)
    .post("/auth/register")
    .send({ name: "Auto Test", email, password });
  assert.equal(res.status, 409);
});

test("login with a wrong password fails", async () => {
  const res = await request(app)
    .post("/auth/login")
    .send({ email, password: "wrong-password" });
  assert.equal(res.status, 401);
});

test("login with the right password returns a token", async () => {
  const res = await request(app).post("/auth/login").send({ email, password });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
  token = res.body.token;
});

test("/auth/me needs a token", async () => {
  const res = await request(app).get("/auth/me");
  assert.equal(res.status, 401);
});

test("/auth/me works with a valid token", async () => {
  const res = await request(app)
    .get("/auth/me")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, email);
});

test("a tampered token is rejected", async () => {
  const res = await request(app)
    .get("/auth/me")
    .set("Authorization", `Bearer ${token}x`);
  assert.equal(res.status, 401);
});

test("a customer cannot use admin routes", async () => {
  const res = await request(app)
    .get("/auth/admin-check")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 403);
});

test("the menu is public", async () => {
  const res = await request(app).get("/menu");
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.items));
});

test("a customer cannot add menu items", async () => {
  const res = await request(app)
    .post("/menu")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Hack Pizza", price: 1, category: "Pizza" });
  assert.equal(res.status, 403);
});

test("login is rate limited after 5 attempts", async () => {
  let last;
  for (let i = 0; i < 6; i++) {
    last = await request(app)
      .post("/auth/login")
      .send({ email, password: "wrong-password" });
  }
  assert.equal(last.status, 429);
});