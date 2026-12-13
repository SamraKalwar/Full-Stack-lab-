# FixFlow — Architecture, Request Lifecycle & Evidence

**Student:** Samra Kalwar (`241942`) — CS-301 Fall 2026 (Assignment 2)

---

## 1. Module Design & Custom Storage Token (`FIXFLOW_STORE`)

The application is split into six NestJS modules so HTTP handling, business logic, and data storage stay decoupled:

- **Controllers** (`AuthController`, `CategoriesController`, `RequestsController`, `ReportsController`) validate route parameters with `ParseIntPipe`, bind validated DTOs, and pass `@CurrentUser()` to services.
- **Services** (`AuthService`, `UsersService`, `CategoriesService`, `RequestsService`, `ReportsService`) hold all rules—ownership checks, active-request limits, technician capacity, category eligibility, state transitions, and rating averages—without storing any per-request state on singleton fields.
- **Custom Provider (`FIXFLOW_STORE`)**: `StorageModule` defines the token `FIXFLOW_STORE` (`src/common/constants/tokens.ts`) and typed interface `FixFlowStore` (`src/storage/fixflow-store.interface.ts`), binding `InMemoryFixFlowStore` via `{ provide: FIXFLOW_STORE, useClass: InMemoryFixFlowStore }`.

### Replacing the Storage Provider Without Touching Services
In `src/storage/storage-replacement.spec.ts`, `RequestsModule` is booted with a separate `Map`-based fake store (`FakeMapFixFlowStore`) using Nest's `.overrideProvider(FIXFLOW_STORE).useValue(fakeStore)`. `RequestsService.create()` executes against the fake store and records the new request and its `OPEN` history entry with zero changes to `RequestsService`.

---

## 2. Concurrency Strategy

To keep check-and-update operations indivisible in a single-process Node.js server (so two parallel requests cannot both pass a capacity check before writing), `InMemoryFixFlowStore` exposes `withTransaction(work)`:

1. **Serialized Mutex Queue:** Each call awaits the previous transaction promise (`txQueue`), ensuring only one check-and-update block executes at a time across `await` boundaries.
2. **Snapshot & Rollback:** Before `work` runs, `withTransaction` takes a snapshot of `users`, `categories`, `requests`, `history`, `feedbacks`, and ID counters. If any business rule fails and throws (`400`/`403`/`404`/`409`), the snapshot is restored so failed operations never leave partial updates or extra audit history.

This is verified in `test/app.e2e-spec.ts` (§11): racing 3 simultaneous `POST /api/requests` calls when a requester already has 4 active requests produces exactly one `201` and two `409` responses (active count stays 5), and racing 2 assignments against a technician with 1 remaining slot produces one `200` and one `409` with no history added to the rejected request.

---

## 3. Instrumented Request Lifecycle (`POST /api/requests`)

On `POST /api/requests`, the binding scope is intentionally minimal and explicit:
- **1 Global Middleware:** `RequestContextMiddleware`
- **2 Controller Guards:** `JwtAuthGuard`, `RolesGuard`
- **1 Global Interceptor:** `ResponseWrapInterceptor` (`APP_INTERCEPTOR`)
- **1 Global Pipe:** `FixFlowValidationPipe` (`APP_PIPE` with `transform`, `whitelist`, `forbidNonWhitelisted`)

Observed behavior from `test/lifecycle-evidence.e2e-spec.ts`:

1. **Success (`201 Created`):**
   `RequestContextMiddleware` (assigns `requestId` & `X-Request-Id`) → `JwtAuthGuard` (passes) → `RolesGuard` (passes `REQUESTER`) → `ResponseWrapInterceptor` (entry) → `ValidationPipe` (trims & validates `CreateRequestDto`) → `RequestsController.create` → `RequestsService.create` → `ResponseWrapInterceptor` (`map` wraps `{ success: true, data, requestId }`) → Middleware `finish` log (`POST /api/requests 201 ...`).
2. **Authentication Failure (`401 Unauthorized`):**
   `RequestContextMiddleware` → `JwtAuthGuard` throws `401` → **Skipped:** `RolesGuard`, `ResponseWrapInterceptor`, `ValidationPipe`, `RequestsController`, `RequestsService` → Standard NestJS `401` JSON returned → Middleware `finish` still logs `status=401` and includes `X-Request-Id`.
3. **Validation Failure (`400 Bad Request`):**
   `RequestContextMiddleware` → `JwtAuthGuard` (passes) → `RolesGuard` (passes) → `ResponseWrapInterceptor` (entry) → `ValidationPipe` throws `400` → **Skipped:** `RequestsController`, `RequestsService`, and interceptor `map()` wrapping → Interceptor `catchError` observes `400` and rethrows unchanged → Middleware `finish` logs `status=400`.

Because NestJS runs **guards before pipes**, guards never assume DTO transformation has already run; record ownership checks live inside services after pipe validation.

---

## 4. Verified Acceptance Test Results

Ran `npm test` and `npm run test:e2e` against the final codebase:
- **Unit / Storage Swap (`npm test`):** `1 passed` (`src/storage/storage-replacement.spec.ts`)
- **E2E Acceptance & Lifecycle (`npm run test:e2e`):** `2 suites, 13 passed` (`test/lifecycle-evidence.e2e-spec.ts`, `test/app.e2e-spec.ts`) covering auth, token expiry, RBAC/ownership isolation, full workflow & reopen/reassignment rating attribution, validation/pagination boundaries, category deactivation, seed reset, lifecycle logging, and capacity-limit concurrency.
