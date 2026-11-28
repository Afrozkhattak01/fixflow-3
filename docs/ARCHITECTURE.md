# FixFlow – Architecture, Lifecycle and Concurrency (≤ 2 pages)

## Modules and dependency injection
`AppModule` imports **StorageModule, UsersModule, AuthModule, CategoriesModule, RequestsModule, ReportsModule** (+ `SeedModule` for demo data).
Controllers only translate HTTP (DTOs, params, status codes); every rule lives in a service. Nothing is instantiated with `new` (the only
manual construction is the global `ValidationPipe`, registered through `APP_PIPE`).

| Module | Provides / exports | Notes |
|---|---|---|
| StorageModule | `FIXFLOW_STORE` (exported) | `{ provide: FIXFLOW_STORE, useClass: InMemoryStore }` |
| UsersModule | `UsersService` | registration path hard-wires `REQUESTER` |
| AuthModule | `AuthService`, `JwtModule`, global `JwtAuthGuard` + `RolesGuard` (`APP_GUARD`) | `@Public()` opens register/login; `@Roles()` drives the role guard |
| CategoriesModule | `CategoriesService` | dispatcher CRUD, active list |
| RequestsModule | `RequestsService`, `FeedbackService`, `RequestAccessPolicy` | policy = ownership/assignment checks |
| ReportsModule | `ReportsService` | `/dashboard`, `/reports/technicians` |

## Custom injection token and storage replacement
`FIXFLOW_STORE` is a `Symbol` (src/storage/store.interface.ts) with a typed contract `FixflowStore`:
`atomic(work)`, `insert`, `getById`, `update`, `find(predicate)`, `clear`. Services use `@Inject(FIXFLOW_STORE) store: FixflowStore`.
`test/fake-store.spec.ts` swaps the binding with `overrideProvider(FIXFLOW_STORE).useValue(new FakeStore())` (a ~25-line array-backed class in
`test/fake.store.ts`) and runs register → login → categories → create → assign → rejected re-assign through the real HTTP stack:
no service code is edited, `app.get(FIXFLOW_STORE)` is the fake, and the fake's call counter proves it served the traffic.

## Concurrency strategy
Node executes JavaScript on one thread. Every state-changing service method is written as one **synchronous** block inside
`store.atomic(() => { load → authorize → check rules → write })`, with **no `await` inside**. Therefore no other request can run between a
check (active-request count, technician workload, current status) and the write that depends on it, so limits cannot be bypassed and an
already-changed status cannot be overwritten. Slow async work (bcrypt hashing, JWT verification) happens *before* the block. `atomic()` also
snapshots the tables and restores them if the block throws, so a rejected action leaves request, assignment and history unchanged.
No request-specific data is kept in singleton fields (identity comes from `req.user`; the trace/request id uses `AsyncLocalStorage`).
Evidence: tests fire 12 parallel creations (exactly 2 succeed at the limit), 5 parallel assignments to one technician (exactly 3 succeed) and two
technicians racing for one request (exactly one wins); failed attempts add no history. A database implementation of the same contract would
implement `atomic()` as a SERIALIZABLE transaction (or `SELECT … FOR UPDATE` on the request/technician rows) and add a version column for
optimistic updates.

## Request lifecycle (instrumented route: `GET /api/requests`)
Order in NestJS: **middleware → guards → interceptors (before) → pipes → controller → service → interceptors (after) → exception filters**.
Components on this route, each bound exactly once: `RequestIdMiddleware` (module `forRoutes('*')`), `JwtAuthGuard` and `RolesGuard` (global,
in that order), `ResponseInterceptor` (global `APP_INTERCEPTOR`), `ValidationPipe` (global `APP_PIPE`, + `ParseIdPipe` on `:id` routes).
`trace()` calls log each stage with the request id (full captured logs: `evidence/lifecycle-evidence.txt`).

| Stage | Success (200) | No token (401) | `limit=500` (400) |
|---|---|---|---|
| 1 Middleware: id, `X-Request-Id`, `finish` listener | ran | ran | ran |
| 2a `JwtAuthGuard` | ran, sets `req.user` | **throws 401** | ran |
| 2b `RolesGuard` | ran | skipped | ran |
| 3 Interceptor entry | ran | skipped | ran |
| 4 `ValidationPipe` (query DTO) | ran, transforms to numbers | skipped | **throws 400** |
| 5 Controller / 6 Service | ran | skipped | skipped |
| 7 Interceptor return | wraps `{success,data,requestId}` | skipped | error branch: re-throws unchanged |
| Final `HTTP` log line (middleware `finish`) | `GET /api/requests 200` | `… 401` | `… 400` |

Because guards run before pipes, the guards never read DTO-transformed data (they use only the token and route metadata); ownership checks
live in services/`RequestAccessPolicy` after the pipes. The final status log is written from the response `finish` event, so requests that
die in a guard (never reaching the interceptor) are still logged; only method, path, status and duration are logged – no body, query string,
headers or tokens.
