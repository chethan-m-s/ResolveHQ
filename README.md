# ResolveHQ

**Report. Track. Resolve.**

ResolveHQ is a full-stack incident tracking MVP built with **FastAPI**, **PostgreSQL**, **SQLAlchemy 2.0**, **Alembic**, and **HTML/CSS/Vanilla JavaScript**. Registered users can create an account, sign in with JWT authentication, report incidents, filter by status or severity, update resolution progress, and view real-time dashboard counts.

> **Learning MVP Notice:** This project is designed as a clean, understandable portfolio MVP—not a production-ready enterprise platform. See [Security & MVP Limitations](#security--mvp-limitations) below.

---

## Features

- **User Authentication**
  - User registration (`POST /api/v1/auth/register`) with email normalization and duplicate detection.
  - Password hashing with **Argon2id** (`argon2-cffi`).
  - Short-lived **JWT** access tokens (`PyJWT`) on login (`POST /api/v1/auth/login`).
  - Profile lookup (`GET /api/v1/auth/me`) and client-side logout.
  - Public registration cannot assign privileged roles.
- **Incident Management (Strict Ownership)**
  - Create incidents (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) defaulting to `OPEN`.
  - List, search, and filter your own incidents by status and severity.
  - View individual incident details and timestamps.
  - Edit title, description, severity, and status.
  - Dedicated status transitions (`OPEN` → `IN_PROGRESS` → `RESOLVED`).
  - Delete owned incidents.
  - Backend queries strictly filter by `user_id == current_user.id` so users cannot read or modify another user's incidents.
- **Dashboard**
  - Live summary totals (`Total`, `Open`, `In Progress`, `Resolved`) and severity breakdown (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) computed from PostgreSQL via `GET /api/v1/dashboard/summary`.
- **Single-Origin Architecture**
  - FastAPI serves both the REST API (`/api/v1/...`) and the frontend (`/`, `/register`, `/dashboard`, `/static/...`) from the same origin, avoiding CORS complexity.

---

## Architecture Overview

```text
Browser (HTML / CSS / Vanilla JS fetch)
        │  Same-origin HTTP + Authorization: Bearer <JWT>
        ▼
FastAPI Application (app/main.py)
  ├── Static & HTML Pages (/, /register, /dashboard, /static/*)
  ├── Auth Router (/api/v1/auth/*)
  ├── Incidents Router (/api/v1/incidents/*)
  └── Dashboard Router (/api/v1/dashboard/summary)
        │  SQLAlchemy 2.0 ORM + Alembic Migrations
        ▼
PostgreSQL 16 (Docker Compose)
  ├── users (1)
  └── incidents (many, FK user_id -> users.id)
```

### Project Structure

```text
ResolveHQ/
├── app/
│   ├── main.py              # FastAPI entry point, router registration, frontend serving
│   ├── config.py            # Environment-backed settings via Pydantic
│   ├── database.py          # SQLAlchemy 2.0 engine, SessionLocal, Base, get_db
│   ├── models.py            # User and Incident ORM models (1-to-many)
│   ├── schemas.py           # Pydantic request/response validation schemas
│   ├── security.py          # Argon2id password hashing and PyJWT token helpers
│   ├── dependencies.py      # Bearer JWT extraction & get_current_user dependency
│   └── routers/
│       ├── auth.py          # /api/v1/auth/*
│       ├── incidents.py     # /api/v1/incidents/*
│       └── dashboard.py     # /api/v1/dashboard/summary
├── frontend/
│   ├── index.html           # Login page (/)
│   ├── register.html        # Registration page (/register)
│   ├── dashboard.html       # Dashboard, incident list, detail & create/edit modals
│   ├── css/styles.css       # Light SaaS theme and responsive layout
│   └── js/
│       ├── api.js           # Shared fetch() wrapper & JWT localStorage helpers
│       ├── auth.js          # Login & registration form handlers
│       └── dashboard.js     # Dashboard summary, filters, CRUD & detail modal logic
├── tests/
│   ├── conftest.py          # Isolated SQLite test DB & FastAPI TestClient fixture
│   ├── test_auth.py         # Registration, login, invalid credentials, /me tests
│   └── test_incidents_and_dashboard.py  # CRUD, ownership isolation, summary tests
├── alembic/                 # Database migration environment & version scripts
├── docker-compose.yml       # PostgreSQL 16 service definition
├── .env.example             # Placeholder environment variables
├── requirements.txt         # Pinned Python dependencies
└── README.md
```

---

## Local Setup Instructions

### Prerequisites

- Python 3.12+
- Docker & Docker Compose

### 1. Clone and create a virtual environment

```bash
python -m venv .venv
```

Activate it:
- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your local values:

```bash
cp .env.example .env
```

Generate a strong `JWT_SECRET_KEY`:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Make sure `DATABASE_URL` in `.env` matches `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`.

### 4. Start PostgreSQL with Docker Compose

```bash
docker-compose up -d
```

### 5. Run Alembic database migrations

```bash
alembic upgrade head
```

### 6. Start the FastAPI server

```bash
uvicorn app.main:app --reload
```

Open your browser at:
- **App UI:** http://127.0.0.1:8000
- **Interactive API Docs (Swagger):** http://127.0.0.1:8000/docs

---

## Running Tests

The Pytest suite uses an isolated in-memory SQLite database so it runs quickly without modifying your PostgreSQL data:

```bash
pytest -v
```

---

## Security & MVP Limitations

- **JWT Storage in `localStorage`:** For simplicity in this learning MVP, the frontend stores the JWT access token in `localStorage`. In a real production system, `localStorage` is readable by JavaScript and therefore vulnerable to **Cross-Site Scripting (XSS)** attacks. Production apps should prefer `HttpOnly`, `Secure`, `SameSite` cookies or a backend-for-frontend (BFF) session pattern.
- **No Refresh Token Rotation:** Tokens are short-lived (`30` minutes by default). Once expired, the user logs in again.
- **No Rate Limiting or Account Lockout:** Should be added before public deployment.

---

## Screenshots

> Add screenshots of your running UI here before showcasing in your portfolio.

- **Login & Registration:** `docs/screenshots/login.png` *(placeholder)*
- **Dashboard Overview:** `docs/screenshots/dashboard.png` *(placeholder)*
- **Incident Detail & Status Transition:** `docs/screenshots/incident-detail.png` *(placeholder)*
