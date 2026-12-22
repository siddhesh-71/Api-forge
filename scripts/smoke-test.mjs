#!/usr/bin/env node
/**
 * APIForge end-to-end smoke test.
 *
 * Usage:
 *   BASE_URL=http://localhost:3000 node scripts/smoke-test.mjs
 *
 * Requires the app to be running and internet access for the public
 * jsonplaceholder.typicode.com endpoint used in the positive execution checks.
 * Registration is rate limited (20 per 15 minutes per client), so avoid running
 * this script in a tight loop.
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:5000").replace(/\/$/, "");
const stamp = Date.now();
const EMAIL = `smoke-${stamp}@example.com`;
const OTHER_EMAIL = `smoke-other-${stamp}@example.com`;
const PASSWORD = "password123";
const SECRET_TOKEN = `secret-${stamp}`;

const PRODUCT_BODY = JSON.stringify({ title: "APIForge", body: "smoke", userId: 1 });

let failures = 0;
let total = 0;

function check(name, condition, detail = "") {
  total += 1;
  if (!condition) failures += 1;
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${!condition && detail ? `  (${detail})` : ""}`);
}

async function call(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });

  const setCookie = response.headers.get("set-cookie");
  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return {
    status: response.status,
    json,
    cookie: setCookie ? setCookie.split(";")[0] : null,
  };
}

const execute = (cookie, payload) => call("/api/execute", { method: "POST", body: payload, cookie });
const emptyRequest = (overrides = {}) => ({
  method: "GET",
  url: "https://jsonplaceholder.typicode.com/users",
  params: [],
  headers: [],
  auth: { type: "none" },
  body: "",
  ...overrides,
});

async function main() {
  console.log(`APIForge smoke test against ${BASE}\n`);

  // ---------------------------------------------------------------- authentication
  const registered = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Smoke Tester", email: EMAIL, password: PASSWORD },
  });
  check("register creates an account and session", registered.status === 201 && Boolean(registered.cookie), `status ${registered.status}`);

  const duplicateRegistration = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Smoke Tester", email: EMAIL, password: PASSWORD },
  });
  check("duplicate registration is rejected", duplicateRegistration.status === 409, `status ${duplicateRegistration.status}`);

  const badLogin = await call("/api/auth/login", { method: "POST", body: { email: EMAIL, password: "wrong-password" } });
  check("invalid login returns 401", badLogin.status === 401, `status ${badLogin.status}`);

  const login = await call("/api/auth/login", { method: "POST", body: { email: EMAIL, password: PASSWORD } });
  check("valid login issues a session cookie", login.status === 200 && Boolean(login.cookie));
  const session = login.cookie;

  const anonymous = await call("/api/collections");
  check("protected API rejects anonymous requests", anonymous.status === 401, `status ${anonymous.status}`);

  const other = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Other User", email: OTHER_EMAIL, password: PASSWORD },
  });
  const otherSession = other.cookie;

  // ---------------------------------------------------------------- real execution
  const getUsers = await execute(session, emptyRequest({ params: [{ key: "id", value: "1", enabled: true }] }));
  check(
    "GET executes against the real API",
    getUsers.status === 200 && getUsers.json?.data?.status === 200 && getUsers.json?.data?.bodyType === "json",
    JSON.stringify(getUsers.json)?.slice(0, 200),
  );
  check(
    "query parameters are appended to the URL",
    getUsers.json?.data?.requestUrl === "https://jsonplaceholder.typicode.com/users?id=1",
    getUsers.json?.data?.requestUrl,
  );

  const createPost = await execute(
    session,
    emptyRequest({
      method: "POST",
      url: "https://jsonplaceholder.typicode.com/posts",
      headers: [{ key: "Accept", value: "application/json", enabled: true }],
      body: PRODUCT_BODY,
    }),
  );
  check("POST sends a JSON body and returns the real 201", createPost.json?.data?.status === 201, `status ${createPost.status}`);

  const invalidJson = await execute(session, emptyRequest({ method: "POST", body: "{not json" }));
  check("invalid JSON body is rejected with INVALID_JSON", invalidJson.json?.error?.code === "INVALID_JSON");

  const invalidUrl = await execute(session, emptyRequest({ url: "not a url" }));
  check("invalid URL is rejected with INVALID_URL", invalidUrl.json?.error?.code === "INVALID_URL");

  const unsupported = await execute(session, emptyRequest({ url: "ftp://example.com/file" }));
  check("non-HTTP protocol is rejected", unsupported.json?.error?.code === "UNSUPPORTED_PROTOCOL");

  const unreachable = await execute(session, emptyRequest({ url: "https://nonexistent-host-apiforge.invalid/" }));
  check("unresolvable host returns DNS_RESOLUTION_FAILED", unreachable.json?.error?.code === "DNS_RESOLUTION_FAILED");

  // SSRF protection
  for (const blockedUrl of [
    "http://127.0.0.1:3000/api/health",
    "http://localhost:3000/",
    "http://10.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/",
  ]) {
    const blocked = await execute(session, emptyRequest({ url: blockedUrl }));
    check(`SSRF: blocks ${blockedUrl}`, blocked.status === 403 && blocked.json?.error?.code === "DESTINATION_BLOCKED", `status ${blocked.status}`);
  }

  const withAuth = await execute(
    session,
    emptyRequest({
      url: "https://jsonplaceholder.typicode.com/todos/1?api_key=should-be-redacted",
      auth: { type: "bearer", token: SECRET_TOKEN },
    }),
  );
  check("bearer auth is forwarded and the request completes", withAuth.json?.data?.status === 200, `status ${withAuth.status}`);

  // ------------------------------------------------- collections and saved requests
  const noCookieCreate = await call("/api/collections", { method: "POST", body: { name: "Anonymous collection" } });
  check("anonymous collection creation is rejected (401)", noCookieCreate.status === 401, `status ${noCookieCreate.status}`);

  const emptyName = await call("/api/collections", { method: "POST", body: { name: "   " }, cookie: session });
  check("empty collection name is rejected (400)", emptyName.status === 400, `status ${emptyName.status}`);

  const collection = await call("/api/collections", {
    method: "POST",
    body: { name: `Smoke ${stamp}`, description: "Created by smoke test" },
    cookie: session,
  });
  check(
    "create collection with name and description",
    collection.status === 201 && collection.json?.data?.description === "Created by smoke test",
    JSON.stringify(collection.json)?.slice(0, 160),
  );
  const collectionId = collection.json?.data?.id;

  const duplicateName = await call("/api/collections", {
    method: "POST",
    body: { name: `  smoke ${stamp}  ` },
    cookie: session,
  });
  check(
    "duplicate collection name is rejected (case-insensitive, 409)",
    duplicateName.status === 409 && duplicateName.json?.error?.code === "CONFLICT",
    `status ${duplicateName.status}`,
  );

  const renamed = await call(`/api/collections/${collectionId}`, {
    method: "PUT",
    body: { name: `Smoke edited ${stamp}`, description: "Updated description" },
    cookie: session,
  });
  check(
    "edit collection name and description",
    renamed.status === 200 &&
      renamed.json?.data?.name === `Smoke edited ${stamp}` &&
      renamed.json?.data?.description === "Updated description",
    JSON.stringify(renamed.json)?.slice(0, 160),
  );

  const saved = await call("/api/requests", {
    method: "POST",
    cookie: session,
    body: {
      collectionId,
      name: "Create Product",
      method: "POST",
      url: "https://jsonplaceholder.typicode.com/posts",
      params: [{ key: "userId", value: "1", enabled: true }],
      headers: [
        { key: "Authorization", value: `Bearer ${SECRET_TOKEN}`, enabled: true },
        { key: "Accept", value: "application/json", enabled: true },
        { key: "X-Trace", value: "keep-me", enabled: false },
      ],
      body: PRODUCT_BODY,
      authType: "bearer",
    },
  });
  check("save a real API request into a collection", saved.status === 201 && Boolean(saved.json?.data?.id), `status ${saved.status}`);
  const requestId = saved.json?.data?.id;
  check(
    "saved request does not persist the Authorization header",
    !JSON.stringify(saved.json?.data?.headers ?? []).includes(SECRET_TOKEN),
  );
  check(
    "disabled header is preserved with its enabled flag",
    (saved.json?.data?.headers ?? []).some((header) => header.key === "X-Trace" && header.enabled === false),
  );

  const detail = await call(`/api/collections/${collectionId}`, { cookie: session });
  check(
    "request count reflects actual saved records",
    detail.json?.data?.collection?.requestCount === 1 && (detail.json?.data?.requests ?? []).length === 1,
    JSON.stringify(detail.json?.data?.collection),
  );

  const loaded = await call(`/api/requests/${requestId}`, { cookie: session });
  check(
    "saved configuration is restored (method, url, params, body, auth type)",
    loaded.json?.data?.method === "POST" &&
      loaded.json?.data?.url === "https://jsonplaceholder.typicode.com/posts" &&
      loaded.json?.data?.params?.[0]?.key === "userId" &&
      loaded.json?.data?.body === PRODUCT_BODY &&
      loaded.json?.data?.authType === "bearer",
    JSON.stringify(loaded.json?.data)?.slice(0, 200),
  );

  const updatedRequest = await call(`/api/requests/${requestId}`, {
    method: "PUT",
    body: { name: "Get Single Product", method: "GET", url: "https://jsonplaceholder.typicode.com/posts/1", body: "" },
    cookie: session,
  });
  check(
    "edit a saved request (name, method, url)",
    updatedRequest.status === 200 &&
      updatedRequest.json?.data?.name === "Get Single Product" &&
      updatedRequest.json?.data?.method === "GET",
    JSON.stringify(updatedRequest.json)?.slice(0, 160),
  );

  const dashboard = await call("/api/dashboard/stats", { cookie: session });
  check(
    "dashboard counts come from stored records",
    dashboard.json?.data?.totals?.collections === 1 && dashboard.json?.data?.totals?.savedRequests === 1,
    JSON.stringify(dashboard.json?.data?.totals),
  );

  const badRequestId = await call("/api/requests/not-a-uuid", { cookie: session });
  check("invalid request ID returns 400", badRequestId.status === 400, `status ${badRequestId.status}`);

  const badCollectionId = await call("/api/collections/not-a-uuid", { cookie: session });
  check("invalid collection ID returns 400", badCollectionId.status === 400, `status ${badCollectionId.status}`);

  const missingCollection = await call("/api/collections/000000000000000000000000", { cookie: session });
  check("missing collection returns 404", missingCollection.status === 404, `status ${missingCollection.status}`);

  // Cross-account access control
  const crossRequestRead = await call(`/api/requests/${requestId}`, { cookie: otherSession });
  check("another account cannot read the request (403)", crossRequestRead.status === 403, `status ${crossRequestRead.status}`);
  const crossRequestUpdate = await call(`/api/requests/${requestId}`, {
    method: "PUT",
    body: { name: "hijacked" },
    cookie: otherSession,
  });
  check("another account cannot modify the request (403)", crossRequestUpdate.status === 403, `status ${crossRequestUpdate.status}`);
  const crossRequestDelete = await call(`/api/requests/${requestId}`, { method: "DELETE", cookie: otherSession });
  check("another account cannot delete the request (403)", crossRequestDelete.status === 403, `status ${crossRequestDelete.status}`);
  const crossCollectionRead = await call(`/api/collections/${collectionId}`, { cookie: otherSession });
  check("another account cannot read the collection (403)", crossCollectionRead.status === 403, `status ${crossCollectionRead.status}`);
  const crossCollectionUpdate = await call(`/api/collections/${collectionId}`, {
    method: "PUT",
    body: { name: "hijacked" },
    cookie: otherSession,
  });
  check("another account cannot modify the collection (403)", crossCollectionUpdate.status === 403, `status ${crossCollectionUpdate.status}`);
  const crossCollectionDelete = await call(`/api/collections/${collectionId}`, { method: "DELETE", cookie: otherSession });
  check("another account cannot delete the collection (403)", crossCollectionDelete.status === 403, `status ${crossCollectionDelete.status}`);

  // Deleting an individual request updates the count
  const deletedRequest = await call(`/api/requests/${requestId}`, { method: "DELETE", cookie: session });
  check("delete an individual saved request", deletedRequest.status === 200, `status ${deletedRequest.status}`);
  const afterRequestDelete = await call(`/api/collections/${collectionId}`, { cookie: session });
  check(
    "request count drops to zero after deleting the request",
    afterRequestDelete.json?.data?.collection?.requestCount === 0 && (afterRequestDelete.json?.data?.requests ?? []).length === 0,
    JSON.stringify(afterRequestDelete.json?.data?.collection),
  );
  const goneRequest = await call(`/api/requests/${requestId}`, { cookie: session });
  check("deleted request returns 404 afterwards", goneRequest.status === 404, `status ${goneRequest.status}`);

  // Persistence: the same reads a browser refresh would perform.
  const refetched = await call(`/api/collections/${collectionId}`, { cookie: session });
  check(
    "collection edits persist after re-fetch (browser refresh)",
    refetched.json?.data?.collection?.name === `Smoke edited ${stamp}` &&
      refetched.json?.data?.collection?.description === "Updated description",
    JSON.stringify(refetched.json?.data?.collection),
  );

  const reSaved = await call("/api/requests", {
    method: "POST",
    cookie: session,
    body: {
      collectionId,
      name: "Get All Users",
      method: "GET",
      url: "https://jsonplaceholder.typicode.com/users",
      params: [{ key: "id", value: "2", enabled: true }],
      headers: [{ key: "Accept", value: "application/json", enabled: true }],
      body: "",
      authType: "none",
    },
  });
  check("save another request into the same collection", reSaved.status === 201, `status ${reSaved.status}`);

  const counts = await call("/api/collections", { cookie: session });
  const listed = (counts.json?.data?.items ?? []).find((item) => item.id === collectionId);
  check("collection list reports the real request count", listed?.requestCount === 1, JSON.stringify(listed));

  // Deleting the collection removes its saved requests too
  const deletedCollection = await call(`/api/collections/${collectionId}`, { method: "DELETE", cookie: session });
  check(
    "delete a collection and report how many requests were removed",
    deletedCollection.status === 200 && deletedCollection.json?.data?.removedRequests === 1,
    JSON.stringify(deletedCollection.json),
  );
  const goneCollection = await call(`/api/collections/${collectionId}`, { cookie: session });
  check("deleted collection returns 404 afterwards", goneCollection.status === 404, `status ${goneCollection.status}`);
  const remainingRequests = await call("/api/requests", { cookie: session });
  check(
    "saved requests inside the deleted collection are removed (no orphans)",
    !(remainingRequests.json?.data?.items ?? []).some((item) => item.collectionId === collectionId),
  );

  // ---------------------------------------------------------------- history
  const history = await call("/api/history?pageSize=50", { cookie: session });
  const items = history.json?.data?.items ?? [];
  check("history records real execution attempts", items.length >= 5, `count ${items.length}`);
  check("history records blocked attempts", items.some((item) => item.outcome === "blocked"));
  check(
    "history never stores credentials",
    !JSON.stringify(history.json).includes(SECRET_TOKEN) && !JSON.stringify(history.json).includes("should-be-redacted"),
  );

  const logout = await call("/api/auth/logout", { method: "POST", cookie: session });
  check("logout clears the session", logout.status === 200);

  console.log(`\n${total - failures}/${total} checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Smoke test crashed:", error);
  process.exit(1);
});
