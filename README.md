# APIForge

APIForge is a full-stack **MERN** (**MongoDB, Express.js, React.js, Node.js**) web-based API testing and management workspace. Build an HTTP request, send it through a secure Express backend, and inspect the **actual** response the target API returns. Save requests into MongoDB collections, revisit execution history, and track activity on a live dashboard.

APIForge never fabricates responses. Every result shown in the UI comes from a real HTTP call made to the target server.

---

## Main features

| Area | What it does |
| --- | --- |
| Accounts | Register, log in, log out. Passwords are hashed with `bcryptjs` (cost 12). Sessions use a signed HS256 JWT in an `httpOnly` cookie. |
| Request builder | GET, POST, PUT, PATCH and DELETE. Query parameters, headers, Bearer/Basic auth, and JSON bodies with frontend & backend validation. Live preview of the final encoded URL. |
| Execution engine | Sends the real request from the Express backend with a timeout, no redirect following, a response-size cap, and SSRF protections. |
| Response viewer | Status, status text, response time, size, and content type. Tabs for Body (formatted and colour-coded JSON), Headers and Raw. Clear panels for network, DNS and timeout failures. |
| Collections | Create with a name and optional description, rename, re-describe and delete. Deleting asks for confirmation and removes all saved requests inside the collection. |
| Saved requests | Open (load into the workspace), Re-run (load and execute immediately), Edit (name, method and URL) and Delete after confirmation. Credentials are never stored. |
| History | Every real execution attempt, with search by URL, filters by method and status, re-run, and clear. Stores metadata only. |
| Dashboard | Totals, success rate, average response time, recent activity and recent collections, all computed from MongoDB. |
| Settings | Update display name, review execution limits, clear history, log out. |

## Technologies used

- **Frontend (`client/`):** React 19, Vite, TypeScript, React Router DOM 7, Tailwind CSS 4, Lucide React
- **Backend (`server/`):** Node.js, Express.js 5, TypeScript, Zod 4, `undici` (with custom SSRF-safe DNS lookup), `ipaddr.js`, `bcryptjs`, `jose`, `cookie-parser`, `cors`
- **Database:** MongoDB with Mongoose ODM (`users`, `collections`, `savedrequests`, `requesthistories`)

## Application architecture

```
Browser (React + Vite SPA, port 5173)
  │  fetch /api/*  (Vite dev proxy → http://localhost:5000)
  ▼
Express.js API Server (server/, port 5000)
  ├─ Routes       (server/src/routes/**)          API endpoints + auth/rate-limit middleware
  ├─ Controllers  (server/src/controllers/**)     Request parsing + response envelope
  ├─ Validators   (server/src/validators/**)      Zod schemas + ObjectId validation
  ├─ Services     (server/src/services/**)        Business rules, ownership checks, SSRF-safe execution
  ├─ Middleware   (server/src/middleware/**)      JWT session auth, rate limiter, centralized error handler
  └─ Models       (server/src/models/**)          Mongoose schemas & indexes → MongoDB
```

---

## Setup and installation

**Prerequisites:** Node.js 20+, npm, and a running MongoDB instance (local MongoDB or MongoDB Atlas).

```bash
# 1. Install backend dependencies
npm --prefix server install

# 2. Install frontend dependencies
npm --prefix client install

# 3. Configure backend environment
cp server/.env.example server/.env
```

Edit `server/.env` if needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | Express API server port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/apiforge` | MongoDB connection string |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for the React app |
| `JWT_SECRET` | generated | HS256 JWT signing secret (min 32 chars; falls back to `.jwt-secret` if unset) |
| `COOKIE_SECURE` | `false` | Set `true` when serving over HTTPS |
| `REQUEST_TIMEOUT_MS` | `15000` | Outbound request timeout (max `60000`) |
| `MAX_RESPONSE_BYTES` | `1000000` | Max response body read (max `10000000`) |

---

## Running the application

Start the Express backend and React frontend in two terminals:

```bash
# Terminal 1 — Express + MongoDB API server (http://localhost:5000)
npm run dev:server

# Terminal 2 — React + Vite frontend (http://localhost:5173)
npm run dev:client
```

Open **http://localhost:5173** in your browser.

### Build & Typecheck

```bash
npm run typecheck
npm run build
```

---

## Testing

Ensure the Express server is running on `http://localhost:5000` (with MongoDB connected and internet access for `jsonplaceholder.typicode.com`):

```bash
npm run test:smoke        # 52 end-to-end checks (auth, execution, SSRF, collections, requests, history, dashboard)
npm run test:collections  # 16 collection loading & isolation checks
npm run test:requests     # 13 add-request & validation checks
```

---

## Known limitations

- **Rate limiting** is in-memory and per process; a shared store such as Redis is needed for multi-instance scaling.
- **Logout** clears the `httpOnly` cookie; issued JWTs expire after 7 days.
- **Redirects** are not followed (`redirect: "manual"`), so 3xx responses are returned as-is.
- **Request bodies** are JSON-only; `multipart/form-data` and WebSockets are not supported.
- **History & saved requests** never persist credentials (`Authorization`, `Cookie`, sensitive query params are redacted/stripped).

---

## Code0 AI development log

| # | Area | Task performed | How Code0 assisted | What was independently checked | Final result |
| --- | --- | --- | --- | --- | --- |
| 1 | Architecture planning | Designed the `client/` + `server/` MERN structure and separated routes, controllers, validators, services, and Mongoose models. | Proposed the modular Express layered layout, shared API response envelope (`{ success, data \| error }`), and Vite proxy setup for `/api/*`. | Reviewed every layer boundary and verified that controllers stay thin and all business/ownership logic resides in `server/src/services/`. | Clean, maintainable MERN separation with zero duplicated validation or response formatting logic. |
| 2 | Express & MongoDB backend | Implemented Mongoose schemas (`User`, `Collection`, `SavedRequest`, `RequestHistory`), JWT `httpOnly` auth, SSRF-safe execution engine, and centralized error handling. | Generated Mongoose models with compound indexes (including `{ userId, nameLower }` uniqueness), `undici` + `ipaddr.js` SSRF checks, and Express 5 error middleware. | Verified MongoDB persistence, duplicate collection `409` handling, cross-user `403` isolation, credential stripping, and SSRF blocking (`127.0.0.1`, `169.254.169.254`, `[::1]`). | All API endpoints, MongoDB operations, and security checks work end-to-end. |
| 3 | React component development | Built the React 19 + Vite SPA with React Router, `AuthContext`, request builder, JSON/header/raw response viewer, collections manager, and history filters. | Adapted components to React Router (`Link`, `useNavigate`, `ProtectedLayout`) and added client-side validation in `AuthForm`, `Workspace`, and `SaveRequestDialog`. | Tested form validation, real HTTP GET/POST execution, saved request reload/re-run, and live dashboard stats in the browser. | Responsive, type-safe React UI with immediate frontend validation and real backend responses. |
| 4 | Debugging and testing | Fixed TypeScript `typeRoots` resolution, `CollectionsManager` router link prop, and ObjectId handling in E2E verification scripts. | Diagnosed the `TS2322` `Link` prop mismatch and the UUID-vs-ObjectId `400`/`404` mismatch in `scripts/smoke-test.mjs`. | Ran `npm run typecheck`, `npm run build`, `smoke-test.mjs` (52/52), `verify-collections-load.mjs` (16/16), and `verify-add-request.mjs` (13/13) after the final edits. | Zero TypeScript/build errors and 81/81 automated E2E checks passing against live MongoDB and Express. |
