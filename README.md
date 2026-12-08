# SwiftParcel Courier Booking & Tracking System

Regional courier booking, parcel tracking, and agent dispatch platform built with React (Vite), Express, and MongoDB.

---

## Project Structure

- `frontend/` — Vite + React SPA (`LoginPage`, `BookParcelPage`, `MyParcelsPage`, lazy-loaded `AgentPanel`)
- `backend/` — Express REST API (`/api/v1/`), Mongoose models (`Customer`, `Hub`, `Parcel`), JWT auth, `node-cache`, and custom `EventEmitter` (Tasks 3–5)

---

## Environment Setup

1. **MongoDB Setup**:
   - Start a local MongoDB instance (`mongod` / Windows service `MongoDB`) on `mongodb://127.0.0.1:27017/swiftparcel` or use a MongoDB Atlas connection string.
   - Verify connectivity with `mongosh` before starting the backend.
   - Seed initial Gujarat hubs and the agent account (`agent@swiftparcel.in` / `Agent@123`) using `npm run seed` inside `backend/`.

2. **Backend Environment (`.env`)**:
   - Copy `backend/.env.example` to `backend/.env` and configure `MONGO_URI`, `JWT_SECRET`, and `PORT` (never commit the real `.env` file).

3. **Frontend Environment (`.env`)**:
   - Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL=http://localhost:5000/api/v1`.

---

## Run Instructions

### Frontend
```bash
cd frontend
npm install
npm run dev
```
To build the production bundle:
```bash
cd frontend
npm run build
```

### Backend
```bash
cd backend
npm install
node server.js
# or
npm start
```

---

## Task 2: Lazy Loading & Bundle Performance Evidence

### (a) Main JS Bundle Size — Before vs. After `React.lazy`

| Build Configuration | Main JS Bundle (`dist/assets/index-*.js`) | Gzip Size | Lazy Chunks Emitted |
| --- | --- | --- | --- |
| **Before lazy loading** (eager import of `AgentPanel`) | `280.25 kB` | `88.05 kB` | None |
| **After lazy loading** (`React.lazy` + `Suspense`) | `278.66 kB` | `88.06 kB` | `AgentPanel-BeyGzUQx.js` (`2.90 kB` / `1.25 kB` gzip) |

**Analysis**:
- Code-splitting `AgentPanel` with `React.lazy(() => import('./pages/AgentPanel'))` extracted the agent dispatch table (`2.90 kB`) out of the primary entry bundle (`280.25 kB` -> `278.66 kB`).
- Customers visiting `/`, `/book`, or `/my-parcels` never download the `AgentPanel` chunk unless an authenticated `agent` navigates to `/agent`, where `<Suspense fallback="Loading agent tools…">` handles the on-demand chunk fetch.

### (b) Vite Build Output Evidence (Separate Chunk)

```text
vite v6.4.6 building for production...
transforming...
✓ 51 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                       0.43 kB │ gzip:  0.30 kB
dist/assets/index-CFg67xKp.css        6.65 kB │ gzip:  1.88 kB
dist/assets/AgentPanel-BeyGzUQx.js    2.90 kB │ gzip:  1.25 kB
dist/assets/index-CNpvbulx.js       278.66 kB │ gzip: 88.06 kB
✓ built in 970ms
```

### (c) Browser DevTools Network Verification (Slow 3G)

- Open the built/preview app (`npm run preview`) with Chrome DevTools **Network** tab set to **Slow 3G**.
- Navigating to `/`, `/book`, or `/my-parcels` loads only `index-*.js` without requesting `AgentPanel-*.js`.
- Navigating to `/agent` as an `agent` user triggers the on-demand download of `AgentPanel-*.js` while `"Loading agent tools…"` is displayed.

---

## Task 3: Express REST API, Middleware Pipeline & Richardson Maturity Model

### REST Endpoints (`/api/v1`)

| Method | Endpoint | Access | Middleware / Behaviour |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Bcrypt password hash, ignores client `role` (forces `customer`), returns `201` / `409` |
| `POST` | `/api/v1/auth/login` | Public | Verifies bcrypt password hash, issues `1h` JWT `{ id, role }`, returns `200` / `401` |
| `GET` | `/api/v1/hubs` | Public | Returns hubs sorted by city/name (`200`) |
| `PATCH` | `/api/v1/hubs/:id` | Agent | `authGuard` + `authorize('agent')`, toggles `isOperational` (`200` / `403` / `404`) |
| `POST` | `/api/v1/parcels` | Customer | `authGuard` + `authorize('customer')` + `validateParcel`, computes charge, saves parcel (`201` / `400`) |
| `GET` | `/api/v1/parcels/my` | Customer | `authGuard` + `authorize('customer')`, lists logged-in customer's parcels (`200`) |
| `GET` | `/api/v1/parcels` | Agent | `authGuard` + `authorize('agent')`, lists all parcels for dispatch (`200` / `403`) |
| `PATCH` | `/api/v1/parcels/:id/cancel` | Owner only | `authGuard`, verifies `parcel.customerId === req.user.id` (`403` if non-owner, `200` on cancel) |
| `PATCH` | `/api/v1/parcels/:id/status` | Agent | `authGuard` + `authorize('agent')`, advances parcel status (`200` / `400` / `403` / `404`) |

### Middleware Pipeline Order

`requestLogger` (global) → `cors()` → `express.json()` → `/api/v1/auth`, `/api/v1/hubs`, `/api/v1/parcels` → `notFound` (404) → `errorHandler` (`{ success: false, message }` without stack traces).

### Richardson Maturity Model Level

**Level 2 (HTTP Verbs + Resource URIs + Status Codes)**

This API reaches **Level 2** because it exposes distinct noun-based resource URIs (`/api/v1/auth`, `/api/v1/hubs`, `/api/v1/parcels`) and uses appropriate HTTP methods (`GET`, `POST`, `PATCH`) paired with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because JSON responses do not embed HATEOAS hypermedia `_links` for state transitions.

### Verified Request Log & Status Coverage

| Check | Endpoint | Observed Status |
| --- | --- | --- |
| Register customer (forced `customer` role, no password returned) | `POST /api/v1/auth/register` | `201` |
| Duplicate email registration | `POST /api/v1/auth/register` | `409` |
| Missing/invalid JWT on protected route | `GET /api/v1/parcels/my` | `401` |
| Customer attempts agent-only hub toggle | `PATCH /api/v1/hubs/:id` | `403` |
| Invalid parcel payload caught by `validateParcel` | `POST /api/v1/parcels` | `400` |
| Customer books 2 kg express parcel (₹135) | `POST /api/v1/parcels` | `201` |
| Non-owner attempts to cancel another user's parcel | `PATCH /api/v1/parcels/:id/cancel` | `403` |
| Agent updates parcel status (`booked` → `in-transit`) | `PATCH /api/v1/parcels/:id/status` | `200` |
| Unknown route | `GET /api/v1/does-not-exist` | `404` |

---

## Task 5: Caching & Asynchronous EventEmitter Evidence

*(To be populated once Task 5 is implemented and measured.)*
