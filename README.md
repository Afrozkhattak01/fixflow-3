# FixFlow – Campus Maintenance and Service Dispatch System

## Student Information

| Detail       | Information                                                                  |
| ------------ | ---------------------------------------------------------------------------- |
| Student Name | Afroz Khattak                                                                |
| Roll Number  | 241855                                                                       |
| Stack        | NestJS 10, TypeScript 5, PostgreSQL, TypeORM 0.3, React 18, Vite, Tailwind   |

## 1. Project Overview

FixFlow is a full-stack **Campus Maintenance and Service Dispatch** web application. Students and staff report campus maintenance issues, dispatchers manage categories and assign technicians, and technicians track and resolve requests.

- **Backend:** NestJS REST API (`/api`) connected to PostgreSQL (`fixflow_db`) via TypeORM.
- **Frontend:** ReactJS + TypeScript + Vite SPA styled with a **Burgundy + Champagne** theme, connected to the NestJS API via Axios with JWT authentication and React Router role-based navigation.

## 2. Technology Stack

**Backend**
- NestJS 10, TypeScript, Express
- PostgreSQL & `pg`
- TypeORM (`@nestjs/typeorm`, `typeorm`)
- JWT Authentication (`@nestjs/jwt`) & `bcryptjs`
- `class-validator` & `class-transformer`

**Frontend (`frontend/`)**
- React 18 & TypeScript
- Vite
- React Router DOM
- React Context API (authentication state)
- Axios (centralized API service with JWT & 401 interceptors)
- Tailwind CSS (Burgundy + Champagne palette)
- Lucide React (icons)

## 3. Project Structure

```text
fixflow-3-main/
├── src/                    # NestJS backend (auth, users, categories, requests, reports, seed, database)
├── frontend/               # ReactJS + Vite + TypeScript frontend
│   ├── src/
│   │   ├── api/            # Centralized Axios API client
│   │   ├── components/     # Sidebar, Navbar, Layout, ProtectedRoute, StatCard, DataTable, Modal, Badges
│   │   ├── context/        # AuthContext (JWT session, login, register, logout)
│   │   ├── pages/          # Login, Register, Dashboard, Requests, CreateRequest, RequestDetails,
│   │   │                   # Categories, Technicians, Reports, Profile, NotFound
│   │   └── types/          # Shared TypeScript interfaces matching backend responses
│   ├── .env.example
│   └── package.json
├── postman/                # Postman collection & environment
├── test/                   # Backend test files
├── .env.example
└── README.md
```

## 4. PostgreSQL Setup

1. Ensure PostgreSQL is running.
2. Create the database:

```sql
CREATE DATABASE fixflow_db;
```

Tables (`users`, `categories`, `technician_categories`, `requests`, `assignments`, `history`, `feedback`) are managed by TypeORM. In development (`NODE_ENV !== 'production'`), schema synchronization is enabled automatically; in production, keep `synchronize` disabled and use migrations.

## 5. Environment Configuration

### Backend (`.env` in project root)
Copy `.env.example` to `.env` and fill in your local values (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Variables:
- `PORT` (default `3000`)
- `JWT_SECRET`
- `JWT_EXPIRES_IN` (default `1h`)
- `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` (`fixflow_db`)
- `SEED_ON_START` (`false` recommended; run `npm run seed` manually)
- Optional: `CORS_ORIGIN` (defaults to `http://localhost:5173,http://127.0.0.1:5173`)

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```powershell
Copy-Item frontend\.env.example frontend\.env
```

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

## 6. Installation & Startup Commands

### Backend
```powershell
npm install
npm run build
npm run seed         # Optional idempotent demo seed (safe to run multiple times)
npm run start:dev    # Starts API at http://localhost:3000/api
```

### Frontend
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev          # Starts Vite app at http://localhost:5173
```

Production build for frontend:
```powershell
cd frontend
npm run build
```

## 7. Demo Accounts (Password: `Demo12345`)

| Email                   | Role       | Supported Categories   |
| ----------------------- | ---------- | ---------------------- |
| alice@fixflow.test      | REQUESTER  | —                      |
| bob@fixflow.test        | REQUESTER  | —                      |
| tech1@fixflow.test      | TECHNICIAN | Electrical, IT Support |
| tech2@fixflow.test      | TECHNICIAN | Plumbing, Furniture    |
| tech3@fixflow.test      | TECHNICIAN | All four categories    |
| dispatcher@fixflow.test | DISPATCHER | —                      |

Public registration (`POST /api/auth/register`) always creates a `REQUESTER` account.

## 8. Main Application Features

- **Authentication:** Register, login, JWT token handling, protected routes, automatic logout on 401/expired token.
- **Role-Based Dashboards:**
  - **REQUESTER:** Create, edit (OPEN), cancel (OPEN), track history, close/reopen (RESOLVED), and submit feedback (CLOSED, once).
  - **TECHNICIAN:** View assigned jobs, monitor workload (`X / 3`), start work (`IN_PROGRESS`), resolve with notes, view assignment history.
  - **DISPATCHER:** View all requests with search/filter/pagination, assign technicians, create/edit/deactivate categories, inspect technicians (workload & ratings), and view live reports.
- **Database Integrity:** PostgreSQL transactions with deadlock-free pessimistic row locks enforce max 5 active requests per requester, max 3 jobs per technician, category support, and single feedback per request.

## 9. API Endpoints (Prefix: `/api`)

| Method | Endpoint                 | Access                  | Purpose                   |
| ------ | ------------------------ | ----------------------- | ------------------------- |
| POST   | `/auth/register`         | Public                  | Register new requester    |
| POST   | `/auth/login`            | Public                  | Login & receive JWT       |
| GET    | `/categories`            | Authenticated           | List active categories    |
| POST   | `/categories`            | DISPATCHER              | Create category           |
| PATCH  | `/categories/:id`        | DISPATCHER              | Update category           |
| POST   | `/requests`              | REQUESTER               | Create request            |
| GET    | `/requests`              | Scoped by role          | Search, filter, paginate  |
| GET    | `/requests/:id`          | Owner / Assigned / Disp | Request details & history |
| PATCH  | `/requests/:id`          | Owner (OPEN)            | Edit request              |
| POST   | `/requests/:id/cancel`   | Owner (OPEN)            | Cancel request            |
| POST   | `/requests/:id/assign`   | DISPATCHER (OPEN)       | Assign technician         |
| POST   | `/requests/:id/start`    | Assigned TECH           | Start work                |
| POST   | `/requests/:id/resolve`  | Assigned TECH           | Resolve request           |
| POST   | `/requests/:id/close`    | Owner (RESOLVED)        | Close request             |
| POST   | `/requests/:id/reopen`   | Owner (RESOLVED)        | Reopen request            |
| POST   | `/requests/:id/feedback` | Owner (CLOSED)          | Submit feedback (once)    |
| GET    | `/dashboard`             | Scoped by role          | Dashboard statistics      |
| GET    | `/reports/technicians`   | DISPATCHER              | Technician ratings        |

## 10. Postman Collection

Import `postman/FixFlow.postman_collection.json` and `postman/FixFlow.postman_environment.json` into Postman with `baseUrl=http://localhost:3000/api`.
