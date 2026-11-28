# FixFlow – Campus Maintenance and Service Dispatch API

## Student Information

| Detail       | Information                                                |
| ------------ | ---------------------------------------------------------- |
| Student Name | Afroz Khattak                                              |
| Roll Number  | 241855                                                     |
| Tested With  | Node.js 22.23.5, npm 10.9.9, NestJS 10.4.x, TypeScript 5.x |

## 1. Project Introduction

FixFlow is a Campus Maintenance and Service Dispatch API developed using **NestJS and TypeScript**.

It helps students report maintenance problems on campus. Dispatchers can assign these requests to technicians, and technicians can update their progress until the issue is resolved.

The project uses REST APIs and stores data in memory using the `FIXFLOW_STORE` provider.

**API Base URL:** `http://localhost:3000/api`

## 2. Technologies Used

- Node.js
- NestJS
- TypeScript
- JWT Authentication
- bcryptjs
- class-validator
- class-transformer
- Jest and Supertest
- Postman and Newman

## 3. User Roles

The system has three types of users:

| Role       | Main Responsibilities                                      |
| ---------- | ---------------------------------------------------------- |
| REQUESTER  | Create and manage maintenance requests and submit feedback |
| TECHNICIAN | View assigned requests, start work, and resolve issues     |
| DISPATCHER | Manage categories and assign requests to technicians       |

Users can register as REQUESTER. Technician and dispatcher accounts are created through the seed command.

## 4. Main Features

- User registration and login.
- Secure password hashing.
- JWT-based authentication.
- Role-based access control.
- Create, edit, view, and cancel maintenance requests.
- Search, filter, and paginate requests.
- Manage maintenance categories.
- Assign requests to technicians.
- Track request status and history.
- Reopen resolved requests.
- Submit feedback after closing a request.
- View dashboards and technician reports.

## 5. Request Status Workflow

A maintenance request follows these stages:

```text
OPEN
  ↓
ASSIGNED
  ↓
IN_PROGRESS
  ↓
RESOLVED
  ↓
CLOSED
```

A requester can also reopen a resolved request:

```text
RESOLVED → OPEN
```

When a request is reopened, its current technician assignment is cleared.

## 6. Project Structure

```text
src/
├── auth/
├── users/
├── categories/
├── requests/
├── reports/
├── seed/
├── storage/
├── common/
├── app.module.ts
└── main.ts

test/
├── fixflow.e2e.spec.ts
├── lifecycle.spec.ts
├── fake-store.spec.ts
├── fake.store.ts
├── helpers.ts
└── setup-env.ts

postman/
docs/
evidence/

.env.example
package.json
package-lock.json
README.md
```

## 7. Installation and Setup

### Requirements

- Node.js
- npm
- Postman (optional)

### Step 1: Install dependencies

```bash
npm install
```

### Step 2: Create the environment file

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` and set your `JWT_SECRET` to a long random value.

The project uses these environment variables:

- `PORT`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `SEED_ON_START`

### Step 3: Start the project

```bash
npm run start
```

For development mode:

```bash
npm run start:dev
```

The API will run at:

`http://localhost:3000/api`

### Step 4: Build the project

```bash
npm run build
```

To run the compiled project:

```bash
npm run start:prod
```

## 8. Seed Data and Demo Accounts

Run this command to load the sample data:

```bash
npm run seed
```

It creates:

- 6 demo users
- 4 maintenance categories
- 7 sample requests with history
- 1 feedback record

**Password for all demo accounts:** `Demo12345`

| Email                   | Role       |
| ----------------------- | ---------- |
| alice@fixflow.test      | REQUESTER  |
| bob@fixflow.test        | REQUESTER  |
| tech1@fixflow.test      | TECHNICIAN |
| tech2@fixflow.test      | TECHNICIAN |
| tech3@fixflow.test      | TECHNICIAN |
| dispatcher@fixflow.test | DISPATCHER |

**Default Categories:**

1. Electrical
2. Plumbing
3. IT Support
4. Furniture

**Important:** This project uses in-memory storage. Data is cleared when the server restarts. The seed data is loaded again when `SEED_ON_START=true`.

## 9. API Endpoints

All endpoints use the `/api` prefix.

| Method | Endpoint                 | Purpose                   |
| ------ | ------------------------ | ------------------------- |
| POST   | `/auth/register`         | Register a new requester  |
| POST   | `/auth/login`            | Login                     |
| GET    | `/categories`            | View active categories    |
| POST   | `/categories`            | Create a category         |
| PATCH  | `/categories/:id`        | Update a category         |
| POST   | `/requests`              | Create a request          |
| GET    | `/requests`              | View and filter requests  |
| GET    | `/requests/:id`          | View request details      |
| PATCH  | `/requests/:id`          | Edit an open request      |
| POST   | `/requests/:id/cancel`   | Cancel a request          |
| POST   | `/requests/:id/assign`   | Assign a technician       |
| POST   | `/requests/:id/start`    | Start assigned work       |
| POST   | `/requests/:id/resolve`  | Resolve a request         |
| POST   | `/requests/:id/close`    | Close a resolved request  |
| POST   | `/requests/:id/reopen`   | Reopen a request          |
| POST   | `/requests/:id/feedback` | Submit feedback           |
| GET    | `/dashboard`             | View dashboard statistics |
| GET    | `/reports/technicians`   | View technician reports   |

Protected endpoints require a JWT access token:

```text
Authorization: Bearer YOUR_ACCESS_TOKEN
```

Register and login are public endpoints.

## 10. Important Business Rules

- Only REQUESTER accounts can register publicly.
- A requester can have a maximum of 5 active requests.
- A technician can have a maximum of 3 active requests.
- A technician must support the request category before assignment.
- Only the assigned technician can start and resolve a request.
- Only the request owner can edit, cancel, close, reopen, or give feedback on their request.
- Feedback can only be submitted once after a request is CLOSED.
- Feedback ratings must be between 1 and 5.
- Every request status change is recorded in its history.
- Invalid request IDs and invalid status changes are rejected.

## 11. API Response Format

Successful API responses follow this format:

```json
{
  "success": true,
  "data": {},
  "requestId": "request-uuid"
}
```

The request ID is also returned in the `X-Request-Id` header.

The API uses standard HTTP status codes, including:

- `200` – Successful request
- `201` – Resource created
- `400` – Invalid input
- `401` – Authentication required
- `403` – Access denied
- `404` – Record not found
- `409` – Conflict or invalid operation

## 12. Testing

Run the tests:

```bash
npm test
```

Build the project:

```bash
npm run build
```

Generate the Postman collection:

```bash
npm run postman:build
```

Run Postman tests with Newman:

```bash
npm run postman:run
```

Start a fresh server before running the Postman collection.

**Test Results:**

- 3 test suites passed.
- 32 tests passed.
- Postman/Newman evidence: 98 requests, 280 assertions, 0 failures.

The `evidence/` folder contains the test results and API execution logs.

## 13. Design and Limitations

- The project uses in-memory storage instead of a database.
- Data is lost when the server stops.
- The application is designed to run as a single process.
- A database would be required for permanent data storage.
- The project does not include refresh tokens, password reset, or rate limiting.

## 14. Conclusion

FixFlow is a maintenance management API that helps manage campus complaints and technician assignments. It demonstrates authentication, authorization, request management, status tracking, feedback, reporting, validation, and automated testing using NestJS and TypeScript.
