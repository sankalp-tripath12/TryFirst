# TryFirst

Browse online, reserve locally, verify before you buy.

A hyperlocal fashion platform: customers find live stock at nearby shops,
reserve items, check quality and fit in person, then buy.

Core loop: Discover -> Reserve -> Shopkeeper prepares -> Customer verifies -> Purchase

## Stack
- Backend: NestJS + TypeScript + Socket.IO (modular monolith)
- Database: PostgreSQL (pgvector image) + TypeORM migrations
- Cache / Health: Redis (`ioredis`)
- Frontend: React + Vite + Tailwind CSS + `socket.io-client`
- Infra: Docker Compose, Render Blueprint (`render.yaml`)

## Architecture decisions
- Modular monolith, not microservices: one deployable app with clear modules
  (`auth`, `shops`, `products`, `reservations`, `websockets`, `planner`,
  `recommendations`, `assistant`, `quality-check`, `health`).
- Postgres is the source of truth for stock. Every stock change writes a row
  to `inventory_events`, so any number can be traced back.
- Row lock before Redis: overselling was a database read problem, so it is
  fixed in the database (`SELECT ... FOR UPDATE` inside a transaction).
  Redis is used for health checks and supports optional TLS/password config.

## Reservation lifecycle & concurrency
Problem: two customers reserving the last unit at the same moment.

Reproduced first, then fixed:
- Without a lock, 60 parallel requests for 1 unit gave 8 successful
  reservations (overselling).
- With a row lock, the same test gives exactly 1.

How it works:
1. The reservation runs in one transaction (`pending` -> `cancelled` / `expired` / `purchased`).
2. The `product_variants` row is locked (`pessimistic_write`), so concurrent requests queue.
3. Stock is checked, decremented, and the reservation + `inventory_events` row are saved.
4. `Idempotency-Key` header: a retried request returns the same reservation.
   A unique index on `(customerId, idempotencyKey)` covers simultaneous retries.
5. A scheduled job (`ReservationExpiryService`, every minute) releases holds that
   expire (30 minutes) and returns stock.

## Real-time WebSocket stock updates
- `StockGateway` (`backend/src/websockets/reservation.gateway.ts`) uses `@nestjs/websockets` + Socket.IO.
- Emits a `stock` event with `{ variantId, stock }` **after** the database transaction commits on:
  - reservation creation (`RESERVED`)
  - reservation cancellation (`RELEASED`)
  - reservation expiry (`RELEASED`)
- The frontend `ProductsPage` connects via `socket.io-client` (`frontend/src/services/socket.ts`)
  and updates the matching product card's stock count in-place without reloading the page.

## Database structure & migrations
Tables: `users`, `shops`, `products`, `product_variants`, `reservations`, `inventory_events`, `quality_checks`.

TypeORM `synchronize` is disabled in production (`synchronize: false`, `migrationsRun: true`).
Set `DB_SYNC=true` only as an explicit local-development fallback.

Migration scripts (run inside `backend/`):
- `npm run migration:run` — run pending migrations (`src/database/data-source.ts`)
- `npm run migration:generate -- src/migrations/<Name>` — generate a new migration from entity changes
- `npm run migration:revert` — revert the last executed migration

On Docker/production start, `AppModule` runs compiled migrations from `dist/migrations/` automatically.

## Features
- Auth with JWT and roles (`customer`, `shopkeeper`), owner-only product creation
- Product search with filters (`q`, `category`, `size`, `maxPrice`) and distance filter (haversine in SQL)
- Reservations: create, list, cancel, shopkeeper marks purchased, automatic expiry
- Real-time stock updates across browser sessions via WebSockets
- Quality check: 3-item checklist and 4 ratings per reservation
- Time-boxed shopping planner: budget + time + occasion gives plans with computed time saved
- Recommendations: cosine similarity over category, color, size and price with plain-language reasons
- Shopkeeper dashboard (create shop and products, view reservations)
- Stock confidence indicator (`green`/`yellow`/`red`) computed from last stock update
- Rule-based assistant (`GET /assistant?q=black shirt under 1500`) backed by real DB queries

## Run locally
Copy `.env.example` to `.env` first and fill in your local values.

1. `docker compose up -d postgres redis`
2. `cd backend && npm install && npm run migration:run && npm run start:dev`
3. `cd backend && npm run seed` (optional sample shops and products)
4. `cd frontend && npm install && npm run dev`

## Run everything in Docker
```bash
docker compose up --build -d
```
- App: `http://localhost:8080`
- API: `http://localhost:4000` (health check at `/health` returns `{"status":"ok","postgres":"up","redis":"up"}`)

## Environment variables
See `.env.example` for the full list:
- Postgres: `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_SSL`
- Redis: `REDIS_HOST`, `REDIS_PORT` (and optional `REDIS_PASSWORD`, `REDIS_TLS`)
- Auth: `JWT_SECRET`, `JWT_EXPIRES_IN`
- App / CORS: `BACKEND_PORT`, `FRONTEND_URL`, `VITE_API_URL`
- Migrations: `DB_SYNC` (`false` in production; set `true` only for local dev auto-sync)

## Testing
With the backend server and Postgres running:

```bash
# Backend build
cd backend && npm run build

# Concurrency and idempotency tests
cd backend && npm test

# Concurrency race test (60 parallel curl requests for 1 unit -> expects 1 success)
cd backend && npm run test:race

# WebSocket stock update integration test (reserve & cancel events)
cd backend && npm run test:ws

# Frontend lint, typecheck, and build
cd frontend && npm run lint && npx tsc --noEmit && npm run build
```

Note: `backend/test/race.test.mjs` uses separate `curl` processes because `fetch` inside one Node process is not concurrent enough to trigger the race.

## Deployment (Render)
The repository includes a Render Blueprint in `render.yaml` provisioning:
- `tryfirst-db` (PostgreSQL)
- `tryfirst-redis` (Key Value)
- `tryfirst-backend` (Docker web service, health check `/health`, runs migrations on boot)
- `tryfirst-frontend` (Static site built with `npm ci && npm run build`)

Set `FRONTEND_URL` on `tryfirst-backend` and `VITE_API_URL` on `tryfirst-frontend` in the Render dashboard after deployment.

## Deliberately not built
- Microservices, Kafka, Elasticsearch, trained ML.
