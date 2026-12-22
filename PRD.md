# APIForge: Product Requirements Document

**Project:** APIForge: full-stack API testing and management platform
**Assessment:** Software Developer Intern, Frigga Cloud Labs
**Version:** 1.0
**Implementation status:** Phase 1 (MVP) complete. Phase 2 items are listed as not implemented.

This document keeps the original requirements and records how each one was met. Where the implementation differs from the original text, the difference is noted in **Implementation note**.

---

## 1. Product overview

APIForge is a web-based API testing and management platform. Developers enter an endpoint, pick an HTTP method, configure parameters, headers, authentication and a body, then execute the request and inspect the response the target API returns. Authenticated users save requests into collections and review their history.

APIForge does **not** generate fake responses or host simulated APIs. Every request goes to an existing external or user-owned API.

**Goal.** A focused, working API testing workspace where developers can create and run real requests, inspect responses, save and organize requests, reuse them, and review history.

**Target users.** Frontend and backend developers, full-stack developers, students learning REST, and developers using third-party APIs.

## 2. Functional requirements and status

### 2.1 Authentication

| Requirement | Status | Where |
| --- | --- | --- |
| Registration with name, email and password | Done | `POST /api/auth/register`, `AuthForm` |
| Login and logout | Done | `POST /api/auth/login`, `POST /api/auth/logout` |
| bcrypt password hashing | Done (bcryptjs, cost 12) | `src/server/services/auth.service.ts` |
| JWT-based sessions | Done (HS256, httpOnly cookie) | `src/server/lib/session.ts` |
| Protected routes and middleware | Done | `src/proxy.ts`, `(app)/layout.tsx`, `requireUser()` |
| Name required, valid email, unique email, password minimum length | Done (8 characters) | `src/server/validators/auth.schema.ts` |
| Invalid credentials return a clear error | Done | `401 INVALID_CREDENTIALS` |
| Users only see their own data | Done | Ownership checks in every service |

### 2.2 API request builder

| Requirement | Status |
| --- | --- |
| GET, POST, PUT, PATCH, DELETE | Done |
| URL input with live preview of the encoded final URL | Done |
| Query parameters: add, edit, delete, enable/disable | Done |
| Custom headers: add, edit, delete, enable/disable | Done |
| Auth: No Auth, Bearer Token, Basic Auth | Done |
| JSON request body with inline validation and format action | Done |
| Send button and Enter key in the URL field | Done |

### 2.3 Execution engine

| Requirement | Status |
| --- | --- |
| Frontend sends configuration to the backend; backend executes the request | Done (`POST /api/execute`) |
| Backend authenticates, validates, applies security checks, executes, returns result | Done |
| All five methods, parameters, headers, auth and JSON bodies forwarded | Done |
| Non-JSON responses handled (text, HTML, empty, binary) | Done |
| 4xx and 5xx returned as results, not crashes | Done |
| Connection failures, DNS failures and timeouts handled | Done |
| Configurable response-size limit | Done (`MAX_RESPONSE_BYTES`) |
| Internal errors hidden from users | Done |
| Never generate a fake success response | Done |

**Implementation note.** The PRD allows Axios or native fetch. The server uses undici's fetch with a custom dispatcher, so every connection goes through the SSRF-safe DNS lookup.

**Security requirements**

| Requirement | Status |
| --- | --- |
| Only HTTP and HTTPS | Done |
| Reject localhost and private networks | Done (IP ranges and hostnames) |
| Block link-local and cloud metadata addresses | Done |
| Resolve hostnames and validate resolved IPs | Done (pre-flight and connect time) |
| Redirects revalidated or disabled | Done: disabled (manual) |
| Request timeouts | Done (15 s default) |
| Response-size limits | Done |
| No arbitrary shell commands or server-side code | Done |
| No reliance on simple string matching | Done (parsed IPs, DNS results, normalised URL) |

### 2.4 Response viewer

| Requirement | Status |
| --- | --- |
| Status code, status text, response time, response size | Done |
| Body, Headers and Raw tabs | Done |
| Formatted, colour-coded JSON | Done |
| Text, HTML and other non-JSON bodies shown as text | Done |
| Clear messages for 201, 204, 400, 401, 403, 404, 500 | Done (hints per status) |
| Network and timeout errors shown in the viewer | Done |

### 2.5 Collections

| Requirement | Status |
| --- | --- |
| Create, rename, delete collections | Done |
| Save a request into a collection | Done |
| Edit a saved request | Done (open in workspace, then Update) |
| Delete a saved request | Done |
| Load a saved request into the builder | Done |

### 2.6 Request history

| Requirement | Status |
| --- | --- |
| Records method, URL, status, execution time, timestamp, outcome | Done |
| View previous requests (paginated) | Done |
| Search by URL | Done |
| Filter by method and by status | Done |
| Re-run a previous request | Done (loads method and URL and sends) |
| Clear history | Done |
| No passwords, bearer tokens or authorization headers stored | Done |
| Real records only | Done |

### 2.7 Dashboard

| Requirement | Status |
| --- | --- |
| Total saved requests, total collections, total request attempts | Done |
| Recent request activity | Done |
| Recent collections | Done |
| All figures computed from the database | Done |

## 3. Application pages

| Page | Route | Status |
| --- | --- | --- |
| Landing page (navbar, hero, description, highlights, how it works, CTAs, footer) | `/` | Done |
| Register | `/register` | Done |
| Login | `/login` | Done |
| Dashboard | `/dashboard` | Done |
| API workspace (sidebar with collections and history, request builder, response viewer) | `/workspace` | Done |
| Collections | `/collections` | Done |
| History | `/history` | Done |
| Settings (profile, limits, clear history, logout) | `/settings` | Done |

## 4. User workflows

1. **Register and log in.** Done. Validation, hashing, storage, session, redirect to dashboard.
2. **Execute a request.** Done. Method, URL, configuration, Send, real response, history row.
3. **Save a request.** Done. Save dialog, choose or create a collection, stored in PostgreSQL. Credentials excluded.
4. **Reuse a saved request.** Done. Open from the sidebar or collections page, edit, Send.

## 5. Data model

Implemented as PostgreSQL tables (see `src/db/schema.ts`):

- **users:** id, name, email (unique), password_hash, created_at, updated_at.
- **collections:** id, user_id, name, description, timestamps.
- **saved_requests:** id, user_id, collection_id, name, method, url, params (JSONB), headers (JSONB), body (text), auth_type, timestamps. There is no column for credentials.
- **request_history:** id, user_id, method, url, status_code, response_time_ms, response_size_bytes, outcome, error_message, created_at.

**Implementation note.** The PRD describes MongoDB documents. The same fields are stored in relational tables, with `userId` and `collectionId` as foreign keys.

## 6. API design

All routes from Section 8 of the original PRD are implemented, with the following additions and naming:

- `PATCH /api/auth/me` updates the display name.
- `GET /api/requests?collectionId=` filters saved requests.
- `GET /api/history/:id` returns one entry.
- `DELETE /api/history` clears history for the current user.
- Responses use `{ success, data }` or `{ success, error }`.

## 7. Non-functional requirements

| Area | Status |
| --- | --- |
| Efficient queries (indexes on user and collection IDs, `(user_id, created_at)`) | Done |
| Paginated history | Done |
| Request and response limits | Done |
| Hashed passwords, protected routes, ownership checks | Done |
| SSRF prevention, rate limiting | Done (in-memory limiter, see limitations) |
| Secrets in environment variables; `.env` ignored by git | Done |
| Modular components; controller-service-model backend | Done |
| Documented environment variables and setup | Done (README) |
| Clean developer UI, loading states, useful errors, responsive layout | Done |

## 8. Testing requirements

| Test case | Expected | Status |
| --- | --- | --- |
| Register a user | Account created | Verified |
| Login with valid credentials | Authenticated | Verified |
| Login with invalid credentials | Error | Verified (401) |
| Valid GET request | Real response displayed | Verified (jsonplaceholder) |
| Valid POST request | Real response displayed | Verified (201) |
| Invalid URL | Validation error | Verified (400) |
| Invalid JSON body | Helpful validation error | Verified (400, parser position) |
| Unavailable host | Network error handled | Verified (DNS failure) |
| Invalid token | Real target API error shown | Covered by the execution path: the target's own 4xx is returned unchanged. Not exercised against a live auth-enforcing API in this build. |
| Save a request | Stored in PostgreSQL | Verified |
| Load a saved request | Configuration restored | Verified (API) |
| Create a collection | Stored | Verified |
| View request history | Real records | Verified |
| Access another user's collection | Denied | Verified (403) |
| Private destination | Rejected | Verified (403, many variants) |

The smoke script in `scripts/smoke-test.mjs` automates most of these.

## 9. Phase 2 (not implemented)

- Environment variables such as `{{base_url}}`.
- Request duplication.
- Dark/light theme switch (dark theme only).
- Request execution analytics beyond the dashboard.
- Advanced filters beyond URL search, method and status.

## 10. Out of scope

WebSocket and GraphQL testing, load testing, team collaboration, monitoring, full Postman parity, and custom scripting or arbitrary code execution. None of these are implemented.

## 11. Known limitations

See the README: [Known limitations](README.md#known-limitations).

## 12. Deliverables

| Deliverable | Location |
| --- | --- |
| Source code | Repository root (`src/`, `scripts/`) |
| README with setup, environment variables, architecture, testing and limitations | `README.md` |
| Product requirements (this document) | `PRD.md` |
| Design notes | `DESIGN.md` |
| `.gitignore` covering `.env`, `node_modules`, build output | `.gitignore` |
| Code0 development log | README, section "Code0 AI development log" |
| Screenshots | To be added under `docs/screenshots/` (see README) |
