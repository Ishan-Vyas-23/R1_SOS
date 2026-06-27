# SOS Service — R1 Super App

Emergency coordination microservice for **Ahmedabad Junction**.  
When a passenger triggers SOS in the app, this service creates an emergency ticket, stores it in PostgreSQL, and exposes it to station authorities who can acknowledge, dispatch, and resolve it.

---

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 18+ |
| Framework | Express 4 |
| Database | PostgreSQL (via `pg` pool) |
| Auth | JWT (shared contract with auth-service) |
| Validation | Zod |
| Logging | Winston |
| API Docs | Swagger UI (`/api-docs`) |
| Tests | Jest + Supertest |

---

## Quick Start

### 1 — Install dependencies
```bash
npm install
```

### 2 — Configure environment
```bash
cp .env.example .env
# Edit .env — set DB credentials and JWT_SECRET to match your auth-service
```

### 3 — Create the database
```sql
CREATE DATABASE r1_sos_db;
```

### 4 — Run migrations
```bash
npm run migrate
```

### 5 — Start the server
```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

Server starts on **http://localhost:4003**  
Swagger UI → **http://localhost:4003/api-docs**  
Health check → **http://localhost:4003/health**

---

## Folder Structure

```
sos-service/
├── package.json
├── jest.config.js
├── .env.example
├── README.md
├── migrations/
│   ├── 001_create_sos_requests.sql
│   ├── 002_create_sos_request_audit.sql
│   └── run_migrations.js
├── tests/
│   ├── setup.js
│   └── sos.test.js
└── src/
    ├── app.js
    ├── server.js
    ├── config/
    │   ├── env.js
    │   └── db.js
    ├── controllers/
    │   └── sos.controller.js
    ├── middleware/
    │   ├── auth.middleware.js
    │   ├── role.middleware.js
    │   ├── validate.middleware.js
    │   └── error.middleware.js
    ├── models/
    │   └── sos.model.js
    ├── routes/
    │   └── sos.routes.js
    ├── services/
    │   └── sos.service.js
    ├── utils/
    │   ├── constants.js
    │   ├── logger.js
    │   └── response.js
    └── validators/
        └── sos.schemas.js
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (default `4003`) |
| `NODE_ENV` | No | `development` / `production` / `test` |
| `DB_HOST` | Yes | PostgreSQL host |
| `DB_PORT` | Yes | PostgreSQL port |
| `DB_NAME` | Yes | Database name |
| `DB_USER` | Yes | Database user |
| `DB_PASSWORD` | Yes | Database password |
| `JWT_SECRET` | Yes | Shared secret — must match auth-service |
| `JWT_ISSUER` | No | JWT issuer claim (default `r1-auth-service`) |
| `SERVICE_NAME` | No | Label used in logs |

---

## Roles

| Role | Description |
|---|---|
| `TOURIST` | Passenger — can create and view their own SOS requests |
| `STATION_STAFF` | Station authority — can manage all SOS tickets |
| `RPF` | Railway Police Force — same authority as STATION_STAFF |
| `ADMIN` | Super authority — full access |

---

## API Endpoints

### Passenger

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/sos` | Create a new SOS request |
| `GET` | `/api/sos/my-requests` | List own SOS history |
| `GET` | `/api/sos/:id` | Get a single SOS request |
| `PATCH` | `/api/sos/:id/cancel` | Cancel an OPEN request |

### Authority (STATION_STAFF / RPF / ADMIN)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/sos/open` | View open queue |
| `GET` | `/api/sos/all` | View all requests |
| `PATCH` | `/api/sos/:id/acknowledge` | Acknowledge an OPEN request |
| `PATCH` | `/api/sos/:id/status` | Update status (general) |
| `PATCH` | `/api/sos/:id/resolve` | Resolve an IN_PROGRESS request |

---

## Emergency Types

`MEDICAL` · `SECURITY` · `WOMAN_SAFETY` · `LOST_CHILD` · `FIRE` · `OTHER`

---

## Status Lifecycle

```
OPEN ──► ACKNOWLEDGED ──► IN_PROGRESS ──► RESOLVED
 │
 └──► CANCELLED
```

Invalid transitions are rejected with `409 Conflict`.  
`RESOLVED` and `CANCELLED` are terminal — no further changes allowed.

---

## Postman Testing Guide

### 1 — Get a JWT from your auth-service
Or generate a test token manually:
```js
const jwt = require('jsonwebtoken');
const token = jwt.sign(
  { sub: 'uuid-here', name: 'Test Passenger', phone: '9999999999', role: 'TOURIST' },
  'your_jwt_secret',
  { issuer: 'r1-auth-service', expiresIn: '1h' }
);
```

### 2 — Create an SOS request (TOURIST)
```
POST /api/sos
Authorization: Bearer <tourist_token>
Content-Type: application/json

{
  "emergency_type": "MEDICAL",
  "station_code": "ADI",
  "platform_number": "3",
  "description": "Passenger feeling unwell near the waiting area"
}
```

### 3 — View open queue (STATION_STAFF)
```
GET /api/sos/open
Authorization: Bearer <staff_token>
```

### 4 — Acknowledge the request
```
PATCH /api/sos/<id>/acknowledge
Authorization: Bearer <staff_token>
Content-Type: application/json

{ "note": "Dispatching medical team" }
```

### 5 — Move to IN_PROGRESS
```
PATCH /api/sos/<id>/status
Authorization: Bearer <staff_token>
Content-Type: application/json

{ "status": "IN_PROGRESS", "note": "Medical team on platform 3" }
```

### 6 — Resolve
```
PATCH /api/sos/<id>/resolve
Authorization: Bearer <staff_token>
Content-Type: application/json

{ "note": "Passenger assisted, situation resolved" }
```

---

## Running Tests

```bash
npm test

# With coverage report
npm test -- --coverage
```

Tests mock the PostgreSQL pool — no live database needed.

---

## Migrations

The runner is idempotent — safe to run multiple times.

```bash
npm run migrate
```

Migration state is tracked in the `schema_migrations` table.

---

## Service Port Convention (R1 Super App)

| Service | Port |
|---|---|
| auth-service | 4001 |
| passenger-assistance-service | 4002 |
| **sos-service** | **4003** |
