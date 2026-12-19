# OrderFlow
![CI](https://github.com/Aman-Dev101/OrderFlow/actions/workflows/ci.yml/badge.svg)

Real-time, event-driven order management platform built with React, Node.js, PostgreSQL, Redis and Kafka.

## Features (in progress)
- JWT authentication with customer/admin roles
- Menu browsing with Redis caching
- Real-time order tracking via WebSockets
- Event-driven processing with Kafka

## Tech Stack
React, Node.js, Express, PostgreSQL, Redis, Kafka, Docker, Render

## Getting Started

Prerequisites: Docker Desktop, Node.js 20+

```bash
git clone https://github.com/YOURUSERNAME/OrderFlow.git
cd OrderFlow
cp .env.example .env
docker compose up -d
```

This starts PostgreSQL (port 5432) and Redis (port 6379).

### Run the API

```bash
cd api
npm install
npm run dev
```

Health check: `GET http://localhost:4000/health`

### Setup database

```bash
cd api
npm run db:init
```

### Auth endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| GET | /auth/me | Logged-in user |
| GET | /menu | Public (cached in Redis) |
| POST / PUT / DELETE | /menu | Admin only |
Login and register are rate limited to 5 requests per minute per IP (Redis).
| POST | /orders | Logged-in user (publishes `order_placed` to Kafka) |
| GET | /orders/my | Logged-in user |