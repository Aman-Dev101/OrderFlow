# OrderFlow

![CI](https://github.com/Aman-Dev101/OrderFlow/actions/workflows/ci.yml/badge.svg)

A full-stack, event-driven food ordering platform. Customers browse a menu, place orders, and watch the order status change **live**. Admins manage orders from a dashboard. Orders flow through **Kafka** to a separate worker service, and **Redis** handles caching and rate limiting.

**Live demo:** coming soon

## Screenshots

| Menu and cart | My orders (live) | Admin dashboard |
|---|---|---|
| ![Menu](docs/screenshots/menu.png) | ![Orders](docs/screenshots/orders.png) | ![Admin](docs/screenshots/admin.png) |

## Features

- Register and login with JWT authentication and customer/admin roles
- Passwords hashed with bcrypt
- Menu served from a Redis cache, cleared automatically when an admin edits it
- Redis-based rate limiting on login and register to slow down brute-force attempts
- Orders saved in PostgreSQL inside a transaction, with prices calculated on the server
- Order events published to Kafka and consumed by a separate worker service
- Live order status updates to the customer's screen over authenticated Socket.IO
- Admin dashboard to view all orders and change their status
- Integration tests and a GitHub Actions CI pipeline
- Whole stack runs with a single `docker compose up`

## Architecture

```mermaid
flowchart LR
  Client["React app"] -->|REST| API["Express API"]
  API --> PG[("PostgreSQL")]
  API <--> Redis[("Redis cache and rate limits")]
  API -->|"order events"| Kafka["Kafka topic: order-events"]
  Kafka --> Worker["Worker service"]
  Worker -->|"Socket.IO, live updates"| Client
```

**Order flow:** the customer places an order, the API saves it in Postgres and publishes an `order_placed` event to Kafka. The worker consumes the event and pushes a live update to that customer's private Socket.IO room. When an admin changes the status, the same path sends an `order_status_changed` event.

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router |
| Backend | Node.js, Express, Zod validation |
| Database | PostgreSQL |
| Cache and rate limiting | Redis |
| Messaging | Apache Kafka (KafkaJS) |
| Real-time | Socket.IO |
| Auth | JWT, bcrypt |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Getting started

Requirements: Docker Desktop (and Node.js 20+ if you want to run the tests).

```bash
git clone https://github.com/YOURUSERNAME/OrderFlow.git
cd OrderFlow
cp .env.example .env
```

On Windows PowerShell use `copy .env.example .env`. Open `.env` and set `JWT_SECRET` to a long random string, for example:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start everything:

```bash
docker compose up -d --build
```

| Service | URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:4000 |
| Live updates (worker) | http://localhost:5000 |

Register an account on the web app. New accounts are customers. To make yourself an admin:

```bash
docker exec -it orderflow-postgres psql -U orderflow -d orderflow -c "UPDATE users SET role='admin' WHERE email='you@example.com';"
```

Then log out and log in again. Admins can add menu items through the API (`POST /menu`) and manage orders on the Admin page.

## API overview

| Method | Endpoint | Access |
|---|---|---|
| POST | /auth/register | Public, rate limited |
| POST | /auth/login | Public, rate limited |
| GET | /auth/me | Logged-in user |
| GET | /menu | Public, cached in Redis |
| POST, PUT, DELETE | /menu | Admin only |
| POST | /orders | Logged-in user, publishes `order_placed` |
| GET | /orders/my | Logged-in user |
| GET | /orders/all | Admin only |
| PATCH | /orders/:id/status | Admin only, publishes `order_status_changed` |
| GET | /health | Public |

## Running the tests

Tests run against real PostgreSQL and Redis, so start them first:

```bash
docker compose up -d postgres redis
cd api
npm install
npm test
```

They cover validation, bcrypt hashing, JWT tampering, role-based access, and the rate limiter. GitHub Actions runs them on every push.

## Design decisions

- **Kafka between the API and worker:** the order API doesn't wait for notifications. If the worker is down, events wait in Kafka and are processed when it comes back.
- **Redis cache with a short TTL:** the menu is read often and changes rarely. If Redis is down, the API falls back to PostgreSQL.
- **Server-side prices:** the client sends only item ids and quantities, so prices can't be tampered with.
- **Same error for wrong email and wrong password:** prevents attackers from finding which emails are registered.
- **Role checks on the server:** the UI hides admin pages, but the API enforces the role.

## Known limitations and next steps

- Events can be lost if Kafka is down right after the database commit. The outbox pattern would fix this.
- Add refresh tokens and email verification
- Add security headers (Helmet) and restrict CORS to the frontend origin
- Show order item details in the UI and add menu management to the admin page