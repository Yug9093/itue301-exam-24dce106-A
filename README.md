# SwiftParcel Courier Booking & Tracking System

Regional courier booking, parcel tracking, and agent dispatch platform built with React (Vite), Express, and MongoDB.

---

## Project Structure

- `frontend/` — Vite + React SPA (`LoginPage`, `BookParcelPage`, `MyParcelsPage`, lazy-loaded `AgentPanel`)
- `backend/` — Express REST API (`/api/v1/`), Mongoose models (`Customer`, `Hub`, `Parcel`), JWT auth, `node-cache`, and custom `EventEmitter` (Tasks 3–5)

---

## Environment Setup

1. **MongoDB Setup**:
   - Start a local MongoDB instance (`mongod`) on `mongodb://127.0.0.1:27017/swiftparcel` or use a MongoDB Atlas connection string.
   - Verify connectivity with `mongosh` before starting the backend.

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

## Task 3: Backend Architecture & MongoDB Schema Evidence

*(To be populated once Task 3 is implemented and measured.)*

---

## Task 5: Caching & Asynchronous EventEmitter Evidence

*(To be populated once Task 5 is implemented and measured.)*
