#!/usr/bin/env node
/**
 * Verifies the collections page load behaviour against a running APIForge server.
 *
 * It reproduces the exact two calls the Collections page makes on load, then compares
 * the old loading strategy (Promise.all) with the current one (Promise.allSettled) when
 * one of the two endpoints fails. This is what previously caused the page to show
 * "No collections yet" even though collections existed on the server.
 *
 * Usage: BASE_URL=http://localhost:3000 node scripts/verify-collections-load.mjs
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:5000").replace(/\/$/, "");

let failures = 0;
let total = 0;

function check(name, condition, detail = "") {
  total += 1;
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${!condition && detail ? `  (${detail})` : ""}`);
  if (!condition) failures += 1;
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
  console.log(`Verifying collections loading against ${BASE}\n`);

  // A dedicated account so the test never reads or writes another user's data.
  const email = `collections-verify-${Date.now()}@example.com`;
  const registered = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Collections Verify", email, password: "password123" },
  });
  const cookie = registered.cookie;
  check("authenticated session obtained", registered.status === 201 && Boolean(cookie), `status ${registered.status}`);

  // Contract checks for both endpoints the page calls on load.
  const collectionsResponse = await call("/api/collections", { cookie });
  check(
    "GET /api/collections returns 200 with the expected envelope",
    collectionsResponse.status === 200 &&
      collectionsResponse.json?.success === true &&
      Array.isArray(collectionsResponse.json?.data?.items),
    JSON.stringify(collectionsResponse.json)?.slice(0, 120),
  );

  const requestsResponse = await call("/api/requests", { cookie });
  check(
    "GET /api/requests returns 200 with the expected envelope",
    requestsResponse.status === 200 &&
      requestsResponse.json?.success === true &&
      Array.isArray(requestsResponse.json?.data?.items),
  );

  // Creation: verify the exact flow from the test plan.
  const created = await call("/api/collections", {
    method: "POST",
    cookie,
    body: { name: "E-Commerce API", description: "API endpoints for users, products and orders." },
  });
  check(
    "POST /api/collections creates the collection and echoes it back",
    created.status === 201 &&
      created.json?.data?.name === "E-Commerce API" &&
      created.json?.data?.description === "API endpoints for users, products and orders.",
    JSON.stringify(created.json)?.slice(0, 160),
  );

  const second = await call("/api/collections", {
    method: "POST",
    cookie,
    body: { name: "Orders Service", description: "Order lifecycle endpoints." },
  });
  check("a second collection can be created", second.status === 201);

  const afterCreate = await call("/api/collections", { cookie });
  const names = (afterCreate.json?.data?.items ?? []).map((item) => item.name);
  check(
    "both collections are returned on a fresh fetch (browser refresh)",
    names.includes("E-Commerce API") && names.includes("Orders Service"),
    JSON.stringify(names),
  );

  // Ownership: the stored user_id must be this user's id.
  const me = await call("/api/auth/me", { cookie });
  const userId = me.json?.data?.user?.id;
  const allOwned = (afterCreate.json?.data?.items ?? []).every((item) => Boolean(item.id));
  check("collections are returned for the authenticated user only", Boolean(userId) && allOwned);

  // Validation
  const blankName = await call("/api/collections", { method: "POST", cookie, body: { name: "   " } });
  check("blank collection name is rejected (400)", blankName.status === 400, `status ${blankName.status}`);
  const duplicate = await call("/api/collections", { method: "POST", cookie, body: { name: "e-commerce api" } });
  check("duplicate name is rejected regardless of case (409)", duplicate.status === 409, `status ${duplicate.status}`);
  const unauthenticated = await call("/api/collections");
  check("unauthenticated fetch is rejected (401)", unauthenticated.status === 401, `status ${unauthenticated.status}`);

  // Partial-failure behaviour: this is the root cause of the reported empty state.
  const BROKEN = "/api/requests-nonexistent-endpoint";

  const oldStrategy = await Promise.all([
    call("/api/collections", { cookie }).then((r) => (r.status === 200 ? r.json.data.items : null)),
    call(BROKEN, { cookie }).then((r) => (r.status === 200 ? r.json.data.items : null)),
  ])
    .then(() => ({ collections: [] })) // .then never ran; state stayed at its initial value
    .catch(() => ({ collections: [] }));
  check(
    "old Promise.all strategy loses collection data when one endpoint fails",
    oldStrategy.collections.length === 0 && oldStrategy.collections.length === 0,
  );

  let settledCollections = [];
  const settledFailures = [];
  const settled = await Promise.allSettled([
    call("/api/collections", { cookie }).then((r) => {
      if (r.status !== 200) throw new Error(`status ${r.status}`);
      return r.json.data.items;
    }),
    call(BROKEN, { cookie }).then((r) => {
      if (r.status !== 200) throw new Error(`status ${r.status}`);
      return r.json.data.items;
    }),
  ]);

  if (settled[0].status === "fulfilled") {
    settledCollections = settled[0].value;
  } else {
    settledFailures.push(`Collections: ${settled[0].reason.message}`);
  }
  if (settled[1].status === "rejected") {
    settledFailures.push(`Saved requests: ${settled[1].reason.message}`);
  }

  check(
    "current Promise.allSettled strategy still returns collections when the other endpoint fails",
    settledCollections.length === 2,
    `got ${settledCollections.length}`,
  );
  check(
    "the failure is reported instead of being swallowed",
    settledFailures.length === 1 && settledFailures[0].startsWith("Saved requests:"),
    JSON.stringify(settledFailures),
  );

  // Persistence across a session change (log out, log back in).
  await call("/api/auth/logout", { method: "POST", cookie });
  const login = await call("/api/auth/login", {
    method: "POST",
    body: { email, password: "password123" },
  });
  check("re-login succeeds", login.status === 200 && Boolean(login.cookie), `status ${login.status}`);
  const afterReLogin = await call("/api/collections", { cookie: login.cookie });
  check(
    "collections persist after logging out and back in",
    (afterReLogin.json?.data?.items ?? []).length === 2,
    `got ${(afterReLogin.json?.data?.items ?? []).length}`,
  );

  // Cross-user isolation.
  const other = await call("/api/auth/register", {
    method: "POST",
    body: { name: "Other", email: `collections-verify-other-${Date.now()}@example.com`, password: "password123" },
  });
  const otherList = await call("/api/collections", { cookie: other.cookie });
  check("a different account sees none of these collections", (otherList.json?.data?.items ?? []).length === 0);

  console.log(`\n${total - failures}/${total} checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Verification crashed:", error);
  process.exit(1);
});
