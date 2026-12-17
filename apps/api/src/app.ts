import { randomUUID } from "node:crypto";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import type { Config } from "./config.ts";
import { HttpError } from "./errors.ts";
import { dashboardRoutes } from "./dashboard.ts";
import { dischargeRoutes } from "./discharge.ts";
import { billingRoutes } from "./billing.ts";
import { admissionRoutes } from "./admissions.ts";
import { consultationRoutes } from "./consultations.ts";
import { schedulingRoutes } from "./scheduling.ts";
import { patientRoutes } from "./patients.ts";
import { canAccessRole, hashPassword, newSessionToken, readSessionCookie, SESSION_COOKIE, tokenHash, verifyPassword } from "./security.ts";
import type { Role } from "./security.ts";

type User = { id: string; name: string; email: string; role: Role };

const emailInput = z.string().trim().toLowerCase().pipe(z.email().max(254));
const loginInput = z.object({ email: emailInput, password: z.string().min(1).max(256) }).strict();
const registrationInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailInput,
  password: z.string().min(8).max(128),
}).strict();
const publicUser = (row: User): User => ({ id: row.id, name: row.name, email: row.email, role: row.role });

export function createApp(pool: Pool, config: Config) {
  const app = express();
  app.disable("x-powered-by");
  // Reverse-proxy trust is deferred until the deployment topology is chosen.
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin" });
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("origin") !== config.appOrigin) {
      return next(new HttpError(403, "ORIGIN_DENIED", "This request origin is not allowed."));
    }
    next();
  });
  app.use(express.json({ limit: "64kb" }));
  const cookieOptions = { httpOnly: true, secure: config.secureCookie, sameSite: "lax" as const, path: "/" };
  const dummyHash = "scrypt-v1$0123456789abcdef0123456789abcdef$" + "0".repeat(128);

  async function limitAuthentication(req: Request, res: Response) {
    const result = await pool.query<{ attempts: number }>(`
      INSERT INTO login_limits(key_hash, attempts) VALUES ($1, 1)
      ON CONFLICT(key_hash) DO UPDATE SET
        attempts = CASE WHEN login_limits.window_started_at < now() - interval '15 minutes' THEN 1 ELSE login_limits.attempts + 1 END,
        window_started_at = CASE WHEN login_limits.window_started_at < now() - interval '15 minutes' THEN now() ELSE login_limits.window_started_at END
      RETURNING attempts`, [tokenHash("auth:" + req.ip)]);
    if (result.rows[0].attempts > 30) {
      res.set("Retry-After", "900");
      throw new HttpError(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Please try again in 15 minutes.");
    }
  }

  // Call inside the same transaction as the account change.
  async function createSession(client: PoolClient, req: Request, userId: string) {
    const token = newSessionToken();
    const expires = new Date(Date.now() + config.sessionHours * 3600000);
    const previous = readSessionCookie(req.headers.cookie);
    if (previous) await client.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash(previous)]);
    await client.query("DELETE FROM sessions WHERE expires_at <= now()");
    await client.query("DELETE FROM login_limits WHERE window_started_at < now() - interval '1 day'");
    await client.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES ($1,$2,$3)", [tokenHash(token), userId, expires]);
    return { token, expires };
  }

  app.get("/api/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  });

  app.post("/api/auth/register", async (req, res) => {
    const parsed = registrationInput.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "VALIDATION_ERROR", "Enter your full name, a valid email and a password of at least 8 characters.");
    await limitAuthentication(req, res);
    const { name, email, password } = parsed.data;
    const passwordHash = await hashPassword(password);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Serialize first-account selection: concurrent registrations cannot both become Admin.
      await client.query("SELECT pg_advisory_xact_lock(481703)");
      const existing = await client.query<{ present: boolean }>("SELECT EXISTS (SELECT 1 FROM users) AS present");
      const role: Role = existing.rows[0].present ? "RECEPTION" : "ADMIN";
      const result = await client.query<User>(
        "INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING id,name,email,role",
        [randomUUID(), name, email, passwordHash, role]);
      const user = result.rows[0];
      const session = await createSession(client, req, user.id);
      await client.query("COMMIT");
      res.cookie(SESSION_COOKIE, session.token, { ...cookieOptions, expires: session.expires });
      res.status(201).json({ user: publicUser(user) });
    } catch (error) {
      await client.query("ROLLBACK");
      if (error && typeof error === "object" && "code" in error && error.code === "23505") {
        throw new HttpError(409, "EMAIL_EXISTS", "An account with this email already exists. Please sign in.");
      }
      throw error;
    } finally { client.release(); }
  });

  app.post("/api/auth/login", async (req, res) => {
    const parsed = loginInput.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "VALIDATION_ERROR", "Enter a valid email address and password.");
    await limitAuthentication(req, res);
    const { email, password } = parsed.data;
    const result = await pool.query<User & { password_hash: string; active: boolean }>(
      "SELECT id, name, email, role, password_hash, active FROM users WHERE email = $1", [email]);
    const row = result.rows[0];
    const valid = await verifyPassword(password, row?.password_hash ?? dummyHash);
    if (!row || !valid || !row.active) throw new HttpError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const session = await createSession(client, req, row.id);
      await client.query("COMMIT");
      res.cookie(SESSION_COOKIE, session.token, { ...cookieOptions, expires: session.expires });
      res.json({ user: publicUser(row) });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally { client.release(); }
  });

  app.post("/api/auth/logout", async (req, res) => {
    const token = readSessionCookie(req.headers.cookie);
    if (token) await pool.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash(token)]);
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    res.status(204).end();
  });

  async function authenticate(req: Request, res: Response, next: NextFunction) {
    try {
      const token = readSessionCookie(req.headers.cookie);
      if (!token) throw new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
      const result = await pool.query<User>(`
        SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active = true`, [tokenHash(token)]);
      if (!result.rows[0]) throw new HttpError(401, "UNAUTHENTICATED", "Your session has expired. Please sign in again.");
      res.locals.user = publicUser(result.rows[0]);
      next();
    } catch (error) { next(error); }
  }
  app.use("/api/patients", authenticate, patientRoutes(pool));
  app.use("/api", authenticate, schedulingRoutes(pool));
  app.use("/api", authenticate, consultationRoutes(pool));
  app.use("/api", authenticate, admissionRoutes(pool));
  app.use("/api", authenticate, billingRoutes(pool));
  app.use("/api", authenticate, dischargeRoutes(pool));
  app.use("/api", authenticate, dashboardRoutes(pool));
  app.get("/api/auth/me", authenticate, (_req, res) => res.json({ user: res.locals.user }));
  app.get("/api/auth/roles", authenticate, (_req, res) => {
    if (!canAccessRole(res.locals.user.role, ["ADMIN"])) throw new HttpError(403, "FORBIDDEN", "This action requires an Admin account.");
    res.json({ roles: [
      { role: "ADMIN", description: "Operational access and restricted clinical/configuration actions." },
      { role: "RECEPTION", description: "Patient registration, appointments, admissions, billing and prepared discharge." },
    ] });
  });
  app.use((_req, _res, next) => next(new HttpError(404, "NOT_FOUND", "The requested endpoint was not found.")));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) return void res.status(error.status).json({ error: { code: error.code, message: error.message, ...(error.fields ? { fields: error.fields } : {}) } });
    if (error && typeof error === "object" && "type" in error && error.type === "entity.parse.failed") {
      return void res.status(400).json({ error: { code: "INVALID_JSON", message: "The request body must be valid JSON." } });
    }
    if (error && typeof error === "object" && "type" in error && error.type === "entity.too.large") {
      return void res.status(413).json({ error: { code: "BODY_TOO_LARGE", message: "The request body is too large." } });
    }
    console.error("API request failed; check database availability and configuration.");
    res.status(503).json({ error: { code: "SERVICE_UNAVAILABLE", message: "The service is temporarily unavailable. Please try again." } });
  });
  return app;
}
