import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.ts";
import { createPool } from "../src/db.ts";
import { readConfig } from "../src/config.ts";
import { canAccessRole, hashPassword, newSessionToken, readSessionCookie, tokenHash, verifyPassword } from "../src/security.ts";

test("salted password hashes verify without storing the password", async () => {
  const password = "Fictional-test-password-42";
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.ok(!first.includes(password));
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.equal(await verifyPassword(password, "invalid"), false);
});
test("session tokens are random and only well-formed cookie values are accepted", () => {
  const token = newSessionToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(token, newSessionToken());
  assert.notEqual(tokenHash(token), token);
  assert.equal(readSessionCookie("other=value; hims_session=" + token), token);
  assert.equal(readSessionCookie("hims_session=forged"), undefined);
  assert.equal(readSessionCookie(undefined), undefined);
});
test("role checks restrict Admin-only operations", () => {
  assert.equal(canAccessRole("ADMIN", ["ADMIN"]), true);
  assert.equal(canAccessRole("RECEPTION", ["ADMIN"]), false);
  assert.equal(canAccessRole("RECEPTION", ["ADMIN", "RECEPTION"]), true);
});
test("configuration uses a single raw database password and rejects invalid settings", () => {
  assert.throws(() => readConfig({}));
  assert.throws(() => readConfig({ POSTGRES_PASSWORD: "CHANGE_ME_DATABASE_PASSWORD" }));
  const password = "raw:$@/#? password";
  const config = readConfig({ POSTGRES_PASSWORD: password, DB_HOST: "db" });
  assert.equal(config.database.password, password);
  assert.equal(config.database.host, "db");
  assert.equal(config.database.database, "hims");
  assert.throws(() => readConfig({ POSTGRES_PASSWORD: password, NODE_ENV: "production", APP_ORIGIN: "http://localhost:3000" }));
  assert.throws(() => readConfig({ POSTGRES_PASSWORD: password, APP_ORIGIN: "https://hims.example/path" }));
  assert.equal(readConfig({ POSTGRES_PASSWORD: password, NODE_ENV: "production", APP_ORIGIN: "https://hims.example" }).secureCookie, true);
});
test("HTTP guards validate registration and reject client-selected roles before touching the database", async () => {
  const config = readConfig({ POSTGRES_PASSWORD: "unused", DB_PORT: "1" });
  const pool = createPool(config.database);
  const server = createApp(pool, config).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const post = (path: string, body: unknown, origin = config.appOrigin) => fetch(base + path, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await fetch(base + "/api/auth/me")).status, 401);
    assert.equal((await fetch(base + "/api/auth/roles")).status, 401);
    assert.equal((await fetch(base + "/api/auth/logout", { method: "POST" })).status, 403);
    assert.equal((await post("/api/auth/register", {}, "https://untrusted.example")).status, 403);
    assert.equal((await post("/api/auth/login", {}, "https://untrusted.example")).status, 403);
    assert.equal((await post("/api/auth/register", { name: "Test User", email: "user@hims.example", password: "short" })).status, 400);
    assert.equal((await post("/api/auth/register", { name: "Test User", email: "user@hims.example", password: "Valid-password", role: "ADMIN" })).status, 400);
    assert.equal((await post("/api/auth/login", { email: "not-an-email", password: "" })).status, 400);
    const malformed = await fetch(base + "/api/auth/login", { method: "POST", headers: { Origin: config.appOrigin, "Content-Type": "application/json" }, body: "{" });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error.code, "INVALID_JSON");
    const response = await fetch(base + "/missing");
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-powered-by"), null);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.end();
  }
});
