# APIForge Design Notes

This document explains the main design decisions behind APIForge, the trade-offs I made, and where each requirement lives in the code.

## Goals

1. Send real HTTP requests and show what the server actually returned.
2. Make outbound requests safe enough to run from a shared server.
3. Keep the request builder and response viewer as the centre of the product.
4. Keep the code modular enough to change one layer without rewriting the others.

## Stack mapping

| PRD requirement | Implementation |
| --- | --- |
| React + Vite frontend | React 19 client components inside Next.js (App Router). Next.js replaces Vite because the project runs as one full-stack app. |
| Express backend | Next.js Route Handlers in `src/app/api/**`. Each handler parses input, calls a service and returns JSON. |
| MongoDB + Mongoose | PostgreSQL + Drizzle ORM (`src/db/schema.ts`). Relations use foreign keys with cascade deletes. |
| Axios or fetch | `undici` fetch with a custom dispatcher (`src/server/lib/outbound-http.ts`). |
| JWT + bcrypt | `jose` (HS256) + `bcryptjs` (cost 12). |
| Zod | Zod 4 schemas in `src/server/validators/**`. |
| Lucide React | Lucide icons throughout the UI. |
| `client/` and `server/` folders | One Next.js app with boundaries: UI in `src/components` and `src/app/(app)`, server code in `src/server`. |

## Layered backend

```
route handler  →  validator (Zod)  →  service (business rules)  →  Drizzle / outbound HTTP
     │                                        │
     └── requireUser()  ─ session lib ────────┘
```

- **Route handlers** do three things: call `requireUser()` when needed, parse input with a Zod schema, and call one service function. They do not contain SQL or business rules.
- **Services** hold the rules: ownership checks, sanitising saved headers, history recording and the execution pipeline. Services are the only layer that touches the database.
- **Errors** are `AppError` instances with a status and a stable code. Any other exception becomes a generic `500`, and the details go to the server log only (`src/server/lib/http.ts`).
- **Response envelope** is `{ success, data }` or `{ success, error: { code, message, details? } }` for every route, so the frontend has one parsing path (`src/lib/client/api-client.ts`).

## Execution pipeline

The core feature is `executeRequest` in `src/server/services/execution.service.ts`:

1. **Parse target URL.** Build the final URL from the base and enabled params. Reject non-HTTP(S) and embedded credentials.
2. **Prepare body.** Parse JSON once and send the trimmed original text, so formatting is preserved.
3. **Build headers.** Validate names and values, drop server-controlled headers, and attach auth.
4. **Assert destination.** `assertAllowedDestination` checks the hostname blocklist, literal IPs and every resolved address (`src/server/lib/ssrf.ts`).
5. **Send.** `sendOutboundRequest` uses a dedicated undici `Agent` whose `connect.lookup` is `safeLookup`. Each socket connection re-resolves and filters addresses, which closes the DNS-rebinding window between step 4 and the connection.
6. **Read body with a cap.** Stream chunks and stop at `MAX_RESPONSE_BYTES`, then cancel the stream.
7. **Classify.** Decide between text, JSON, empty and binary. Pick the outcome from the status code.
8. **Record history.** Write one safe metadata row for the attempt, whether it succeeded or failed.

Failures are classified by walking the `cause` chain of the undici error. This turns raw network errors into `TARGET_TIMEOUT`, `DNS_RESOLUTION_FAILED`, `CONNECTION_REFUSED`, `TARGET_UNREACHABLE` or `DESTINATION_BLOCKED`, which the UI can explain.

**Why a target's 4xx or 5xx still returns 200 from APIForge.** The target's status belongs to the response data. APIForge's own status code is about whether the attempt completed. This keeps "the API said 404" separate from "the API could not be reached", which the UI shows differently.

## Security design

- **Defence in depth for SSRF.** Name checks, IP checks and connect-time checks each catch different bypasses. Name checks are cheap and produce clear errors. IP checks cover literal IPs and DNS answers. The connect-time lookup covers rebinding.
- **No redirect following.** This removes an entire class of bypasses, at the cost of a manual step for users.
- **Credentials never persist.** The auth object exists only in the request payload. Saved requests and history have no column for credentials. Credential-bearing headers are removed server-side even if the client sends them.
- **Ownership is data-level.** Every query includes the owner's ID, and a direct lookup that finds another user's record returns `403`.
- **Proxy is a convenience, not the gate.** `src/proxy.ts` checks only for a cookie, so a redirect happens early. Real authorisation is in each route and page.

## Data model

```
users ─┬─< collections ─┬─< saved_requests
       │                 (collection_id, cascade)
       └─< request_history
```

- `saved_requests.params` / `headers` are JSONB arrays of `{ key, value, enabled }`. This matches how the UI edits them and avoids an extra table.
- `saved_requests.body` is text. Storing the exact body text keeps formatting for the user.
- `request_history` holds only `method`, `url` (redacted), `status_code`, timings, size, `outcome` and a short `error_message`.
- Indexes: `(user_id, created_at)` for paginated history, `user_id` and `collection_id` for lists, unique `users.email`.
- **Deleting a collection** removes its saved requests and then the collection inside one transaction, so requests can never be orphaned. The service returns how many requests were deleted and the route passes that back to the UI for the confirmation dialog and success notice.
- **Collection names** are unique per user, compared case-insensitively after trimming. This is enforced in the service (`409 CONFLICT`) rather than by a database constraint, which keeps renames simple but leaves a small race window under concurrent writes.
- History is paginated at 15 per page on the page and capped at 50 on the API. Search uses `ILIKE` with escaped wildcards.

## Frontend design

- **Server vs client components.** Protected pages are server components that check the session and render shells. Interactive areas (workspace, collections, history, settings, auth) are client components that call the API.
- **Workspace state** lives in one container component (`Workspace.tsx`). Child components receive values and callbacks. Derived values such as the body JSON error and the URL preview are computed with `useMemo`, so typing does not re-render the whole tree.
- **Deep links.** `/workspace?request=<id>` loads a saved request. `/workspace?method=GET&url=…&run=1` pre-fills and sends a history entry. Keying the workspace by these parameters resets its state cleanly.
- **Visual language.** Dark navy background, subtle borders, restrained accent colours, monospace for URLs, bodies and headers, and method colours that scan quickly.
- **Responsive layout.** The sidebar becomes a top bar below `md`. The workspace stacks its collections panel above the builder below `lg`.

## Validation strategy

- **Client:** immediate feedback for JSON bodies (inline error, Send blocked), empty URL, required names, and passwords shorter than 8 characters.
- **Server:** the authoritative checks, using Zod schemas and service rules. The client is never trusted.

## Trade-offs and what I would change next

| Decision | Benefit | Cost | Next step |
| --- | --- | --- | --- |
| In-memory rate limiter | Zero dependencies | Not shared across instances | Move to Redis |
| Stateless JWT sessions | No session table | Cannot revoke before expiry | Add a session/denylist table |
| No redirect following | Strong SSRF guarantee | Users follow chains by hand | Re-validate each hop behind a flag |
| History stores redacted URL only | No secret leakage | Re-run may lack credentials | Optional encrypted per-user secret store |
| JSON-only bodies | Simpler and safer parsing | No form or multipart | Add multipart with size limits |
| Single Next.js app | One deploy, shared types | Less separation than two packages | Split into a monorepo if the API is shared |

## Testing approach

- Type checking (`tsc --noEmit`) and a production build run on every change.
- `scripts/smoke-test.mjs` exercises the public API end to end, including the security checks.
- Manual checks are listed in the README with results.
