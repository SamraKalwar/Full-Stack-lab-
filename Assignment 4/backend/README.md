# FixFlow — Campus Maintenance & Service Dispatch API

**Course:** Full Stack Web Development (CS-301) — Assignment 3 (Database Integration)  
**Student Name:** Samra Kalwar  
**Roll Number:** 241942  

**Tested Environment:**
- **Node.js:** `v20.18.1`
- **npm:** `10.8.2`
- **NestJS:** `@nestjs/core ^10.4.15`, `@nestjs/common ^10.4.15`, `@nestjs/jwt ^10.2.0`
- **Database & ORM:** `typeorm ^0.3.20`, `@nestjs/typeorm ^10.0.2`, `sqlite3` (default) / `pg` (PostgreSQL)
- **TypeScript:** `^5.7.2`

---

## 1. What FixFlow Does

FixFlow is a NestJS backend API built for managing university campus maintenance complaints from submission to completion and feedback. Instead of informal calls or messages, the system tracks every request with strict role permissions, capacity limits, valid status transitions, and a complete audit trail.

There are three user roles:
- **Requester:** Registers publicly, submits maintenance requests (max 5 active at a time), edits or cancels requests while still `OPEN`, confirms (`close`) or reopens `RESOLVED` work, and submits feedback once `CLOSED`.
- **Technician:** Views assigned jobs, starts work (`ASSIGNED → IN_PROGRESS`), and resolves jobs with a resolution note (`IN_PROGRESS → RESOLVED`).
- **Dispatcher:** Manages service categories, views all requests, assigns `OPEN` requests to eligible technicians who have matching categories and fewer than 3 active jobs, and checks system-wide reports and technician ratings.

---

## 2. Project Structure

- `src/database/` — TypeORM configuration (`data-source.ts`, `database.module.ts`), relational entities (`CategoryEntity`, `UserEntity`, `ServiceRequestEntity`, `StatusHistoryEntity`, `FeedbackEntity`), SQL migration (`InitialFixFlowSchema1700000000000`), and CLI scripts (`db-check.ts`, `db-migrate.ts`, `db-seed.ts`).
- `src/storage/` — Storage contract (`FixFlowStore`), custom provider token (`FIXFLOW_STORE`), database-backed `TypeOrmFixFlowStore` (with transactional `DataSource.transaction` + serialized write safety), legacy `InMemoryFixFlowStore`, and seed helper (`seedFixFlowStore`).
- `src/users/` — User lookups and safe user projection (never exposes `passwordHash`).
- `src/auth/` — Registration, login, JWT signing/verification (`JwtAuthGuard`), and role enforcement (`RolesGuard`, `@Roles()`).
- `src/categories/` — Category listing, creation, updates, and deactivation.
- `src/requests/` — Core request workflow, scoped search/filtering/pagination, audit history, and feedback submission.
- `src/reports/` — Role-specific dashboards (`GET /api/dashboard`) and technician feedback ratings.
- `src/common/` — Request ID and HTTP logging middleware, `{ success, data, requestId }` response wrapper interceptor, strict `ValidationPipe`, enums, and DTO transforms.

---

## 3. Setup & Configuration

1. Install packages:
   ```bash
   npm install
   ```

2. Setup `.env` and initialize the database:
   ```bash
   npm run setup:env
   npm run db:check
   npm run db:migrate
   npm run db:seed
   ```
   Variables in `.env.example`:
   - `PORT=3000`
   - `JWT_SECRET=...` (secret key used to sign/verify JWT tokens)
   - `JWT_EXPIRES_IN=1h`
   - `AUTO_SEED=true` (automatically populates demo data if the database is empty)
   - `LIFECYCLE_TRACE=false`
   - `DB_TYPE=sqlite` (supports `sqlite` or `postgres`)
   - `DB_SQLITE_PATH=./data/fixflow.sqlite`
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (for PostgreSQL)

---

## 4. Running, Seeding & Testing

```bash
# Check database connection and table status
npm run db:check

# Run TypeORM schema migrations
npm run db:migrate

# Seed demo data into the database
npm run db:seed

# Run the standalone seed script to inspect demo data & accounts
npm run seed

# Compile TypeScript into dist/
npm run build

# Start the API server (http://localhost:3000/api)
npm run start

# Start in watch mode during development
npm run start:dev

# Run unit tests (includes FIXFLOW_STORE provider swap test)
npm test

# Run full E2E acceptance & lifecycle tests against the database
npm run test:e2e

# Run all test suites together
npm run test:all
```

### How Database Persistence & Reset Work
`StorageModule` now provides `TypeOrmFixFlowStore` under the `FIXFLOW_STORE` token, persisting all users, categories, service requests, status history audit logs, and feedback in a relational SQLite (or PostgreSQL) database across server restarts. Calling `seedFixFlowStore(store, { reset: true })` (used by `npm run db:seed` and E2E tests) truncates all tables, resets auto-increment IDs back to `1`, and populates the initial dataset cleanly.

---

## 5. Seeded Demonstration Accounts

All seeded accounts share the password: `Password123`

| Role | Name | Email | Password | Supported Category IDs |
| --- | --- | --- | --- | --- |
| `DISPATCHER` | Amina Tariq | `dispatcher@fixflow.edu` | `Password123` | — |
| `TECHNICIAN` | Bilal Ahmed | `tech1@fixflow.edu` | `Password123` | `[1, 3]` (Electrical, IT Support) |
| `TECHNICIAN` | Sara Khan | `tech2@fixflow.edu` | `Password123` | `[2, 4]` (Plumbing, Furniture) |
| `TECHNICIAN` | Usman Raza | `tech3@fixflow.edu` | `Password123` | `[1, 2, 3, 4]` (All 4 categories) |
| `REQUESTER` | Hassan Ali | `requester1@fixflow.edu` | `Password123` | — |
| `REQUESTER` | Zainab Noor | `requester2@fixflow.edu` | `Password123` | — |

**Seeded Categories:** `1: Electrical`, `2: Plumbing`, `3: IT Support`, `4: Furniture`.

---

## 6. API Endpoints & Sample Payloads

Base URL: `http://localhost:3000/api`  
All routes except `/auth/register` and `/auth/login` require `Authorization: Bearer <accessToken>`.

### Authentication
- `POST /api/auth/register` (`201`) — Public requester signup (always creates `REQUESTER`; rejects `role`, `userId`, or extra fields):
  ```json
  {
    "fullName": "Tariq Mahmood",
    "email": "tariq@fixflow.edu",
    "password": "Password123"
  }
  ```
- `POST /api/auth/login` (`200`) — Returns `{ accessToken, user }`:
  ```json
  {
    "email": "requester1@fixflow.edu",
    "password": "Password123"
  }
  ```

### Service Categories
- `GET /api/categories` (`200`) — Lists active categories (any authenticated user).
- `POST /api/categories` (`201`, Dispatcher) — Creates a new category:
  ```json
  {
    "name": "HVAC & Cooling",
    "description": "Air conditioning units and classroom ventilation systems.",
    "active": true
  }
  ```
- `PATCH /api/categories/:id` (`200`, Dispatcher) — Updates or deactivates a category:
  ```json
  {
    "active": false
  }
  ```

### Service Requests & Workflow
- `POST /api/requests` (`201`, Requester) — Submits a new request (max 5 active):
  ```json
  {
    "title": "Projector HDMI port damaged",
    "description": "HDMI cable in Room 302 does not output signal to ceiling projector.",
    "categoryId": 3,
    "building": "CS Building",
    "room": "302",
    "priority": "HIGH"
  }
  ```
- `GET /api/requests?search=projector&categoryId=1&status=OPEN&priority=HIGH&page=1&limit=10` (`200`) — Role-scoped list sorted newest first (`id` tie-breaker).
- `GET /api/requests/:id` (`200`) — Permitted request details, category, assignment, chronological `history`, and `feedback`.
- `PATCH /api/requests/:id` (`200`, Owning Requester while `OPEN`) — Updates allowed fields (`title`, `description`, `categoryId`, `building`, `room`, `priority`).
- `POST /api/requests/:id/cancel` (`200`, Owning Requester while `OPEN`) — Moves `OPEN → CANCELLED`.
- `POST /api/requests/:id/assign` (`200`, Dispatcher while `OPEN`) — Assigns eligible technician (max 3 active jobs):
  ```json
  {
    "technicianId": 2
  }
  ```
- `POST /api/requests/:id/start` (`200`, Assigned Technician while `ASSIGNED`) — Moves `ASSIGNED → IN_PROGRESS`.
- `POST /api/requests/:id/resolve` (`200`, Assigned Technician while `IN_PROGRESS`) — Moves `IN_PROGRESS → RESOLVED`:
  ```json
  {
    "resolutionNote": "Replaced damaged HDMI wall faceplate and verified 1080p output."
  }
  ```
- `POST /api/requests/:id/close` (`200`, Owning Requester while `RESOLVED`) — Moves `RESOLVED → CLOSED`.
- `POST /api/requests/:id/reopen` (`200`, Owning Requester while `RESOLVED`) — Clears assignment, keeps history, moves `RESOLVED → OPEN`:
  ```json
  {
    "reason": "Display signal cuts out again after five minutes of use."
  }
  ```
- `POST /api/requests/:id/feedback` (`201`, Owning Requester while `CLOSED`) — Submits one rating (`1–5`) and optional comment:
  ```json
  {
    "rating": 5,
    "comment": "Fast and thorough repair."
  }
  ```

### Dashboard
- `GET /api/dashboard` (`200`) — Returns counts by status for requesters, assigned counts + workload for technicians, and system-wide counts by status/category + per-technician workload and average rating (rounded to 2 decimal places, or `null` if no feedback) for dispatchers.

---

## 7. Postman Testing & Architecture Notes

- Import `postman/FixFlow.postman_collection.json` and `postman/FixFlow.postman_environment.json` into Postman, select the environment, and run folders `1` through `4` in order. The login requests save tokens directly into environment variables.
- See [EVIDENCE.md](./EVIDENCE.md) for the request lifecycle trace, `FIXFLOW_STORE` replacement proof, concurrency explanation, and acceptance test summary.

---

## 8. Limitations & Acknowledgements

- **Relational Database Persistence:** Powered by TypeORM (`TypeOrmFixFlowStore`) swapped seamlessly under `FIXFLOW_STORE` in `StorageModule` without changing business services or controllers. Supports SQLite by default and PostgreSQL via `.env`.
- **ACID Transactions & Concurrency:** Capacity-sensitive operations (`withTransaction`) execute inside real database transactions (`DataSource.transaction`) with serialized write coordination.
- **Out-of-scope extensions:** Refresh tokens and token revocation lists are not included since they are optional and outside the assessed scope.
- **Acknowledgements:** Built with NestJS (`docs.nestjs.com`), `class-validator`, `class-transformer`, and `bcryptjs`. AI assistance was used during development and verification in line with course guidelines.
