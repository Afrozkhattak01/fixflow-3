# FixFlow – Campus Maintenance and Service Dispatch API

## Student Information

| Detail       | Information                                                       |
| ------------ | ----------------------------------------------------------------- |
| Student Name | Afroz Khattak                                                     |
| Roll Number  | 241855                                                            |
| Stack        | NestJS 10.4.x, TypeScript 5.x, PostgreSQL, TypeORM 0.3.x          |

## 1. Project Introduction

FixFlow is a Campus Maintenance and Service Dispatch REST API developed using **NestJS, TypeScript, TypeORM, and PostgreSQL**.

It helps students report maintenance problems on campus. Dispatchers manage categories and assign requests to technicians, and technicians update progress until issues are resolved and closed.

All persistent data (users, categories, requests, assignments, history, feedback, and technician category mappings) is stored in **PostgreSQL** (`fixflow_db`) using TypeORM repositories and transactions with pessimistic row locking.

**API Base URL:** `http://localhost:3000/api`

## 2. Technologies Used

- Node.js
- NestJS
- TypeScript
- PostgreSQL & `pg`
- TypeORM (`@nestjs/typeorm`, `typeorm`)
- JWT Authentication (`@nestjs/jwt`)
- bcryptjs
- class-validator & class-transformer
- Jest & Supertest
- Postman & Newman

## 3. User Roles

| Role       | Main Responsibilities                                      |
| ---------- | ---------------------------------------------------------- |
| REQUESTER  | Create and manage maintenance requests and submit feedback |
| TECHNICIAN | View assigned requests, start work, and resolve issues     |
| DISPATCHER | Manage categories, assign requests, and view reports       |

Public registration (`POST /api/auth/register`) always creates a `REQUESTER`. Technician and dispatcher accounts are created through the idempotent seed command.

## 4. Database Tables & Relationships

Database: **`fixflow_db`**

| Table                   | Purpose                                                               | Key Constraints / Indexes                                                        |
| ----------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `users`                 | User accounts (`id`, `fullName`, `email`, `passwordHash`, `role`, `createdAt`) | `UNIQUE(email)`, `passwordHash` hidden (`select: false`)                         |
| `categories`            | Maintenance categories (`id`, `name`, `description`, `active`, `createdAt`) | `UNIQUE(name)` (plus case-insensitive check in service)                          |
| `technician_categories` | Many-to-many join table (`technicianId`, `categoryId`)                | Composite PK, FKs to `users` and `categories`                                    |
| `requests`              | Maintenance requests with status, priority, location, and assignee    | FKs to `categories` and `users` (requester, assignedTech, resolvedByTech); indexed on `[requesterId, status]`, `[assignedTechnicianId, status]`, `[categoryId]`, `[createdAt, id]` |
| `assignments`           | Assignment records (`assignedAt`, `endedAt`, `endReason`)             | FKs to `requests` and `users`; partial unique index ensuring one active (`endedAt IS NULL`) assignment per request |
| `history`               | Audit trail of every status transition (`oldStatus`, `newStatus`, `actorId`, `at`, `note`) | Reuses `fixflow_request_status` enum; FKs to `requests` and `users`; indexed on `[requestId, at, id]` |
| `feedback`              | Requester rating (1–5) and comment for closed requests                | `UNIQUE(requestId)`, `CHECK (rating >= 1 AND rating <= 5)`, FKs to `requests` and `users` |

## 5. Request Status Workflow

```text
OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED
OPEN -> CANCELLED
RESOLVED -> OPEN  (reopen: clears assignment, preserves history & ends previous assignment)
```

All transitions are enforced through `ALLOWED_TRANSITIONS` inside PostgreSQL transactions.

## 6. Installation and PostgreSQL Setup

### Requirements

- Node.js & npm
- PostgreSQL (running locally or remotely)
- Postman (optional)

### Step 1: Create the PostgreSQL Database

Create a database named `fixflow_db`:

```sql
CREATE DATABASE fixflow_db;
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Update `.env` with your local values (never commit `.env`):

- `PORT` — HTTP server port (default `3000`)
- `JWT_SECRET` — long random string used to sign JWTs
- `JWT_EXPIRES_IN` — token lifetime (e.g. `1h`)
- `DB_HOST` — PostgreSQL host (default `localhost`)
- `DB_PORT` — PostgreSQL port (default `5432`)
- `DB_USERNAME` — PostgreSQL username
- `DB_PASSWORD` — PostgreSQL password
- `DB_DATABASE` — `fixflow_db`
- `SEED_ON_START` — `true` to auto-run the idempotent seed on boot, `false` otherwise

> **Schema synchronization:** TypeORM `synchronize` is enabled automatically only when `NODE_ENV !== 'production'` and `DB_SYNCHRONIZE !== 'false'`. In production, always keep `synchronize` disabled and run explicit migrations.

### Step 4: Build the Project

```bash
npm run build
```

### Step 5: Seed Demo Data (Optional, Idempotent)

```bash
npm run seed
```

Safe to run multiple times — it checks for existing records and will not duplicate users, categories, requests, or feedback, nor wipe existing data.

**Password for all demo accounts:** `Demo12345`

| Email                   | Role       | Supported Categories             |
| ----------------------- | ---------- | -------------------------------- |
| alice@fixflow.test      | REQUESTER  | —                                |
| bob@fixflow.test        | REQUESTER  | —                                |
| tech1@fixflow.test      | TECHNICIAN | Electrical, IT Support           |
| tech2@fixflow.test      | TECHNICIAN | Plumbing, Furniture              |
| tech3@fixflow.test      | TECHNICIAN | All four categories              |
| dispatcher@fixflow.test | DISPATCHER | —                                |

**Default Categories:** Electrical, Plumbing, IT Support, Furniture.

### Step 6: Start the API

```bash
# Development (watch mode)
npm run start:dev

# Production build
npm run build
npm run start:prod
```

The API listens at: `http://localhost:3000/api`

## 7. API Endpoints

All endpoints use the `/api` prefix.

| Method | Endpoint                 | Roles / Access          | Purpose                   |
| ------ | ------------------------ | ----------------------- | ------------------------- |
| POST   | `/auth/register`         | Public                  | Register a new requester  |
| POST   | `/auth/login`            | Public                  | Login & receive JWT       |
| GET    | `/categories`            | Any authenticated       | List active categories    |
| POST   | `/categories`            | DISPATCHER              | Create a category         |
| PATCH  | `/categories/:id`        | DISPATCHER              | Update a category         |
| POST   | `/requests`              | REQUESTER               | Create a request          |
| GET    | `/requests`              | Scoped by role          | Search, filter, paginate  |
| GET    | `/requests/:id`          | Owner / Assigned / Disp | Request details & history |
| PATCH  | `/requests/:id`          | Owner (OPEN only)       | Edit an open request      |
| POST   | `/requests/:id/cancel`   | Owner (OPEN only)       | Cancel a request          |
| POST   | `/requests/:id/assign`   | DISPATCHER              | Assign a technician       |
| POST   | `/requests/:id/start`    | Assigned TECHNICIAN     | Start assigned work       |
| POST   | `/requests/:id/resolve`  | Assigned TECHNICIAN     | Resolve a request         |
| POST   | `/requests/:id/close`    | Owner (RESOLVED only)   | Close a resolved request  |
| POST   | `/requests/:id/reopen`   | Owner (RESOLVED only)   | Reopen a resolved request |
| POST   | `/requests/:id/feedback` | Owner (CLOSED only)     | Submit feedback (once)    |
| GET    | `/dashboard`             | Scoped by role          | Dashboard statistics      |
| GET    | `/reports/technicians`   | DISPATCHER              | Technician rating report  |

Protected endpoints require:

```text
Authorization: Bearer <accessToken>
```

## 8. Important Business Rules

- Public registration always assigns `REQUESTER` and never returns an access token.
- Password hashes are never returned in API responses.
- A requester can have a maximum of **5 active requests** (enforced under a PostgreSQL row lock on the requester).
- A technician can have a maximum of **3 ASSIGNED/IN_PROGRESS jobs** (enforced under a PostgreSQL row lock on the technician).
- Only active categories can receive new requests.
- Technicians can only be assigned to categories they support.
- Deadlock-free locking order: `requests` row is always locked before `users` row.
- Feedback is accepted only after a request is `CLOSED`, once per request (enforced by transaction lock + DB `UNIQUE(requestId)` constraint).
- Every status transition is recorded atomically in `history`.

## 9. Response Format

Success responses are wrapped as:

```json
{
  "success": true,
  "data": {},
  "requestId": "request-uuid"
}
```

Every response also includes the `X-Request-Id` header. Errors return standard NestJS HTTP exception payloads without stack traces.

## 10. Postman Testing

1. Start PostgreSQL and ensure `fixflow_db` exists.
2. Seed the database: `npm run seed`
3. Start the server: `npm run start:dev`
4. Import `postman/FixFlow.postman_collection.json` and `postman/FixFlow.postman_environment.json` into Postman.
5. Verify `baseUrl` is `http://localhost:3000/api`.
6. Run the Auth login requests first (e.g. `dispatcher@fixflow.test`, `alice@fixflow.test`, `tech1@fixflow.test` with password `Demo12345`) or run the collection sequentially via Collection Runner.
7. Restart the server and re-query `GET /api/requests` or `GET /api/categories` to confirm persistence in PostgreSQL.
