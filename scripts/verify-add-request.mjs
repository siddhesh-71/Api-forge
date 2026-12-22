#!/usr/bin/env node
/**
 * Verifies adding saved requests (GET, POST, ...) directly inside a collection.
 *
 * Usage: BASE_URL=http://localhost:3000 node scripts/verify-add-request.mjs
 * Creates its own temporary account and collection, and does not touch other data.
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:5000").replace(/\/$/, "");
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
  });
  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return { status: response.status, json, cookie: response.headers.get("set-cookie")?.split(";")[0] ?? null };
}

async function main() {
  console.log(`Verifying add-request-to-collection against ${BASE}\n`);
  const stamp = Date.now();
  const reg = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Add Request Verify", email: `add-req-${stamp}@example.com`, password: "password123" },
  });
  const cookie = reg.cookie;
  check("temporary account created", reg.status === 201 && Boolean(cookie), `status ${reg.status}`);

  const col = await call("/api/collections", {
    method: "POST",
    cookie,
    body: { name: "E-Commerce API", description: "API endpoints for users, products and orders." },
  });
  const collectionId = col.json?.data?.id;
  check("collection created", col.status === 201 && Boolean(collectionId));

  // GET and POST added to the same collection, exactly as the Add request form sends them.
  const getReq = await call("/api/requests", {
    method: "POST",
    cookie,
    body: {
      collectionId,
      name: "Get All Users",
      method: "GET",
      url: "https://jsonplaceholder.typicode.com/users",
      params: [],
      headers: [],
      body: "",
      authType: "none",
    },
  });
  check("GET request added to the collection", getReq.status === 201 && getReq.json?.data?.method === "GET", `status ${getReq.status}`);

  const postReq = await call("/api/requests", {
    method: "POST",
    cookie,
    body: {
      collectionId,
      name: "POST https://jsonplaceholder.typicode.com/posts",
      method: "POST",
      url: "https://jsonplaceholder.typicode.com/posts",
      params: [],
      headers: [],
      body: "",
      authType: "none",
    },
  });
  check("POST request added to the collection", postReq.status === 201 && postReq.json?.data?.method === "POST", `status ${postReq.status}`);

  const detail = await call(`/api/collections/${collectionId}`, { cookie });
  const methods = (detail.json?.data?.requests ?? []).map((r) => r.method).sort();
  check(
    "collection shows both requests with the right methods",
    JSON.stringify(methods) === JSON.stringify(["GET", "POST"]),
    JSON.stringify(methods),
  );
  check("collection request count is 2 from real records", detail.json?.data?.collection?.requestCount === 2);

  // Validation: the same rules the UI enforces, enforced on the server too.
  const noUrl = await call("/api/requests", {
    method: "POST",
    cookie,
    body: { collectionId, name: "x", method: "GET", url: "   " },
  });
  check("empty URL is rejected (400)", noUrl.status === 400, `status ${noUrl.status}`);

  const badScheme = await call("/api/requests", {
    method: "POST",
    cookie,
    body: { collectionId, name: "x", method: "GET", url: "ftp://example.com/file" },
  });
  check("non-http URL is rejected (400)", badScheme.status === 400, `status ${badScheme.status}`);

  const notAUrl = await call("/api/requests", {
    method: "POST",
    cookie,
    body: { collectionId, name: "x", method: "GET", url: "just some text" },
  });
  check("malformed URL is rejected (400)", notAUrl.status === 400, `status ${notAUrl.status}`);

  const badMethod = await call("/api/requests", {
    method: "POST",
    cookie,
    body: { collectionId, name: "x", method: "HEAD", url: "https://example.com" },
  });
  check("unsupported method is rejected (400)", badMethod.status === 400, `status ${badMethod.status}`);

  const noCollection = await call("/api/requests", {
    method: "POST",
    cookie,
    body: { name: "x", method: "GET", url: "https://example.com" },
  });
  check("request without a collection is rejected (400)", noCollection.status === 400, `status ${noCollection.status}`);

  const otherReg = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Intruder", email: `add-req-other-${stamp}@example.com`, password: "password123" },
  });
  const intruder = await call("/api/requests", {
    method: "POST",
    cookie: otherReg.cookie,
    body: { collectionId, name: "x", method: "GET", url: "https://example.com" },
  });
  check("another user cannot add a request to this collection (403)", intruder.status === 403, `status ${intruder.status}`);

  // Persistence: fresh fetch after the requests were added.
  const again = await call("/api/requests", { cookie });
  const inCollection = (again.json?.data?.items ?? []).filter((r) => r.collectionId === collectionId);
  check("both requests persist and are listed for the owner", inCollection.length === 2, `got ${inCollection.length}`);

  console.log(`\n${total - failures}/${total} checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Verification crashed:", error);
  process.exit(1);
});
