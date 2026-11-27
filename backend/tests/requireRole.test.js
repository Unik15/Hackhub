import test from "node:test";
import assert from "node:assert/strict";
import express from "express";

// Set fake env values before dynamically importing modules that touch config/supabase.js
process.env.SUPABASE_URL = "https://test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
process.env.SUPABASE_ANON_KEY = "test-anon-key";
process.env.JWT_SECRET = "test-jwt-secret";

const { requireRole } = await import("../middleware/requireRole.js");

/**
 * Creates an Express app with a single route guarded by requireRole,
 * using an injected hasRole function so no Supabase is needed.
 */
function createApp(hasRoleFn, requiredRole = "organizer") {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    // Simulate requireAuth populating req.userId from a test header
    const userId = req.headers["x-test-userid"];
    if (userId) req.userId = userId;
    next();
  });
  app.get(
    "/protected",
    requireRole(requiredRole, hasRoleFn),
    (req, res) => res.json({ ok: true, role: req.requiredRole })
  );
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err.message });
  });
  return app;
}

async function request(app, method, path, headers = {}) {
  // Spin up a real HTTP server (port 0) like passwordReset.test.js does
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { "content-type": "application/json", ...headers },
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("requireRole allows access when user has the required role", async () => {
  const app = createApp(async (userId, role) => userId === "user-1" && role === "organizer");

  const res = await request(app, "GET", "/protected", { "x-test-userid": "user-1" });
  assert.equal(res.status, 200);
  assert.equal(res.data.ok, true);
});

test("requireRole denies access when user lacks the required role", async () => {
  const app = createApp(async (userId, role) => userId === "user-1" && role === "student");

  const res = await request(app, "GET", "/protected", { "x-test-userid": "user-1" });
  assert.equal(res.status, 403);
  assert.equal(res.data.code, "ROLE_REQUIRED");
});

test("requireRole denies access when no user is authenticated", async () => {
  const app = createApp(async () => true);

  const res = await request(app, "GET", "/protected");
  assert.equal(res.status, 401);
  assert.equal(res.data.error, "Authentication is required");
});

test("requireRole supports checking the student role", async () => {
  const app = createApp(
    async (userId, role) => userId === "user-2" && role === "student",
    "student"
  );

  const res = await request(app, "GET", "/protected", { "x-test-userid": "user-2" });
  assert.equal(res.status, 200);
});

test("requireRole supports checking the admin role", async () => {
  const app = createApp(
    async (userId, role) => userId === "user-3" && role === "admin",
    "admin"
  );

  const res = await request(app, "GET", "/protected", { "x-test-userid": "user-3" });
  assert.equal(res.status, 200);
});
