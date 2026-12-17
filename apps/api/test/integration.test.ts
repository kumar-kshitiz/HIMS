import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import pg from "pg";
import { createApp } from "../src/app.ts";
import { readConfig } from "../src/config.ts";
import { newSessionToken, tokenHash } from "../src/security.ts";

test("real PostgreSQL registration, authentication lifecycle and role authorization", async t => {
  const config = readConfig();
  const adminPool = new pg.Pool({ ...config.database, connectionTimeoutMillis: 5000 });
  const schema = "hims_test_" + randomUUID().replaceAll("-", "");
  assert.match(schema, /^hims_test_[a-f0-9]{32}$/);
  let schemaCreated = false;
  let pool: pg.Pool | undefined;
  let server: ReturnType<ReturnType<typeof createApp>["listen"]> | undefined;
  try {
    await adminPool.query('CREATE SCHEMA "' + schema + '"');
    schemaCreated = true;
    pool = new pg.Pool({ ...config.database, options: "-c search_path=" + schema, connectionTimeoutMillis: 5000 });
    await pool.query(await readFile(new URL("../../../database/migrations/001_auth.sql", import.meta.url), "utf8"));
    server = createApp(pool, config).listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server!.once("listening", resolve));
    const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    const password = "Integration-only-" + randomUUID();
    const call = (path: string, method = "GET", body?: unknown, cookie?: string, origin = config.appOrigin) =>
      fetch(base + path, { method, headers: { ...(method !== "GET" ? { Origin: origin, "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const register = (email: string, extra: Record<string, unknown> = {}) => call("/api/auth/register", "POST", { name: "Fictional Test User", email, password, ...extra });
    let adminId = "", receptionId = "", adminEmail = "", receptionEmail = "";
    let adminCookie = "", receptionCookie = "";
    const login = (role: "ADMIN" | "RECEPTION", cookie?: string) => call("/api/auth/login", "POST", { email: role === "ADMIN" ? adminEmail : receptionEmail, password }, cookie);

    await t.test("concurrent first registrations create exactly one Admin and sign in both users", async () => {
      const responses = await Promise.all([register("first@hims.example"), register("second@hims.example")]);
      for (const response of responses) {
        assert.equal(response.status, 201);
        const header = response.headers.get("set-cookie")!;
        assert.match(header, /HttpOnly/i); assert.match(header, /SameSite=Lax/i);
        const data = await response.json();
        assert.equal(data.user.password_hash, undefined);
        if (data.user.role === "ADMIN") {
          adminId = data.user.id; adminEmail = data.user.email; adminCookie = header.split(";")[0];
        } else {
          assert.equal(data.user.role, "RECEPTION");
          receptionId = data.user.id; receptionEmail = data.user.email; receptionCookie = header.split(";")[0];
        }
      }
      assert.ok(adminId); assert.ok(receptionId);
      const counts = await pool!.query("SELECT role, count(*)::int AS count FROM users GROUP BY role");
      assert.equal(counts.rows.find(row => row.role === "ADMIN").count, 1);
      assert.equal(counts.rows.find(row => row.role === "RECEPTION").count, 1);
      assert.equal((await call("/api/auth/me", "GET", undefined, adminCookie)).status, 200);
      assert.equal((await call("/api/auth/me", "GET", undefined, receptionCookie)).status, 200);
    });
    assert.ok(adminId && receptionId, "Registration setup must succeed before lifecycle checks.");
    await t.test("duplicate emails are normalized; public requests cannot choose an Admin role", async () => {
      const duplicate = await register("  " + adminEmail.toUpperCase() + "  ");
      assert.equal(duplicate.status, 409);
      assert.equal((await duplicate.json()).error.code, "EMAIL_EXISTS");
      assert.equal((await register("third@hims.example", { role: "ADMIN" })).status, 400);
      const response = await register("third@hims.example");
      assert.equal(response.status, 201);
      assert.equal((await response.json()).user.role, "RECEPTION");
      const count = await pool!.query("SELECT count(*)::int AS count FROM users WHERE role='ADMIN'");
      assert.equal(count.rows[0].count, 1);
    });
    await t.test("anonymous and forged sessions are rejected", async () => {
      assert.equal((await call("/api/auth/me")).status, 401);
      assert.equal((await call("/api/auth/me", "GET", undefined, "hims_session=" + newSessionToken())).status, 401);
    });
    await t.test("bad credentials and missing accounts have identical public errors", async () => {
      const bad = await call("/api/auth/login", "POST", { email: adminEmail, password: "wrong" });
      const missing = await call("/api/auth/login", "POST", { email: "absent@hims.example", password: "wrong" });
      assert.equal(bad.status, 401); assert.equal(missing.status, 401);
      assert.deepEqual(await bad.json(), await missing.json());
    });
    await t.test("newly registered accounts can sign in again with persistent hashed sessions", async () => {
      const adminResponse = await login("ADMIN");
      assert.equal(adminResponse.status, 200);
      const header = adminResponse.headers.get("set-cookie")!;
      assert.match(header, /HttpOnly/i); assert.match(header, /SameSite=Lax/i); assert.match(header, /Path=\//i);
      if (config.secureCookie) assert.match(header, /; Secure/i);
      adminCookie = header.split(";")[0];
      assert.equal((await adminResponse.json()).user.role, "ADMIN");
      const token = adminCookie.split("=")[1];
      const stored = await pool!.query("SELECT token_hash FROM sessions WHERE token_hash=$1 AND user_id=$2", [tokenHash(token), adminId]);
      assert.equal(stored.rows[0].token_hash, tokenHash(token));
      assert.notEqual(stored.rows[0].token_hash, token);
      const receptionResponse = await login("RECEPTION");
      assert.equal(receptionResponse.status, 200);
      receptionCookie = receptionResponse.headers.get("set-cookie")!.split(";")[0];
    });
    await t.test("Admin-only API enforces permissions independently of navigation", async () => {
      assert.equal((await call("/api/auth/roles", "GET", undefined, adminCookie)).status, 200);
      assert.equal((await call("/api/auth/roles", "GET", undefined, receptionCookie)).status, 403);
    });
    await t.test("login rotates the supplied existing session", async () => {
      const oldCookie = adminCookie;
      const response = await login("ADMIN", oldCookie);
      assert.equal(response.status, 200);
      adminCookie = response.headers.get("set-cookie")!.split(";")[0];
      assert.notEqual(adminCookie, oldCookie);
      assert.equal((await call("/api/auth/me", "GET", undefined, oldCookie)).status, 401);
    });
    await t.test("inactive users and expired sessions are denied", async () => {
      await pool!.query("UPDATE users SET active=false WHERE id=$1", [receptionId]);
      assert.equal((await call("/api/auth/me", "GET", undefined, receptionCookie)).status, 401);
      await pool!.query("UPDATE users SET active=true WHERE id=$1", [receptionId]);
      await pool!.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE user_id=$1", [receptionId]);
      assert.equal((await call("/api/auth/me", "GET", undefined, receptionCookie)).status, 401);
    });
    await t.test("cross-origin logout is denied; genuine logout revokes the session", async () => {
      assert.equal((await call("/api/auth/logout", "POST", undefined, adminCookie, "https://untrusted.example")).status, 403);
      assert.equal((await call("/api/auth/me", "GET", undefined, adminCookie)).status, 200);
      const logout = await call("/api/auth/logout", "POST", undefined, adminCookie);
      assert.equal(logout.status, 204);
      assert.match(logout.headers.get("set-cookie")!, /Expires=Thu, 01 Jan 1970/i);
      assert.equal((await call("/api/auth/me", "GET", undefined, adminCookie)).status, 401);
      assert.equal((await call("/api/auth/logout", "POST", undefined, adminCookie)).status, 204);
    });
    await t.test("registration and login share a persistent authentication rate limit", async () => {
      await pool!.query("INSERT INTO login_limits(key_hash,attempts) VALUES($1,30) ON CONFLICT(key_hash) DO UPDATE SET attempts=30,window_started_at=now()", [tokenHash("auth:127.0.0.1")]);
      const response = await login("ADMIN");
      assert.equal(response.status, 429);
      assert.equal(response.headers.get("retry-after"), "900");
      assert.equal((await register("rate-limited@hims.example")).status, 429);
    });
  } finally {
    if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
    if (pool) await pool.end();
    if (schemaCreated) await adminPool.query('DROP SCHEMA "' + schema + '" CASCADE');
    await adminPool.end();
  }
});
