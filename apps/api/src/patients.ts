import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { Pool } from "pg";
import { z } from "zod";
import { HttpError } from "./errors.ts";
import { canAccessRole } from "./security.ts";
import { escapeSearch, patientId, patientInput, patientQuery, patientUpdate } from "./patient-validation.ts";

const columns = `id, uhid, full_name AS "fullName", date_of_birth::text AS "dateOfBirth",
  gender, phone, address, emergency_contact_name AS "emergencyContactName",
  emergency_contact_phone AS "emergencyContactPhone", created_at AS "createdAt", updated_at AS "updatedAt"`;
const fieldColumns = {
  fullName: "full_name", dateOfBirth: "date_of_birth", gender: "gender", phone: "phone",
  address: "address", emergencyContactName: "emergency_contact_name", emergencyContactPhone: "emergency_contact_phone",
} as const;

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fields[key]) fields[key] = issue.message;
  }
  throw new HttpError(400, "VALIDATION_ERROR", "Check the supplied patient details.", fields);
}

export function patientRoutes(pool: Pool) {
  const router = Router();
  router.use((_req, res, next) => {
    if (!canAccessRole(res.locals.user.role, ["ADMIN", "RECEPTION"])) {
      return next(new HttpError(403, "FORBIDDEN", "Your role cannot access patient records."));
    }
    next();
  });

  router.get("/", async (req, res) => {
    const { search, page: requestedPage } = parse(patientQuery, req.query);
    const pattern = "%" + escapeSearch(search) + "%";
    const digits = search.replace(/\D/g, "");
    const phonePattern = digits ? "%" + digits + "%" : null;
    const where = `WHERE full_name ILIKE $1 OR uhid ILIKE $1 OR phone ILIKE $1
      OR ($2::text IS NOT NULL AND phone ILIKE $2)`;
    const count = await pool.query<{ total: string }>("SELECT count(*) AS total FROM patients " + where, [pattern, phonePattern]);
    const total = Number(count.rows[0].total);
    const pageSize = 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const result = await pool.query(
      `SELECT ${columns} FROM patients ${where} ORDER BY created_at DESC, id DESC LIMIT $3 OFFSET $4`,
      [pattern, phonePattern, pageSize, (page - 1) * pageSize]);
    res.json({ patients: result.rows, total, page, pageSize, totalPages });
  });

  router.post("/", async (req, res) => {
    const input = parse(patientInput, req.body);
    const result = await pool.query(`INSERT INTO patients
      (id,full_name,date_of_birth,gender,phone,address,emergency_contact_name,emergency_contact_phone)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${columns}`,
      [randomUUID(), input.fullName, input.dateOfBirth, input.gender, input.phone, input.address, input.emergencyContactName, input.emergencyContactPhone]);
    res.status(201).json({ patient: result.rows[0] });
  });

  router.get("/:id", async (req, res) => {
    const id = parse(patientId, req.params.id);
    const result = await pool.query(`SELECT ${columns} FROM patients WHERE id=$1`, [id]);
    if (!result.rows[0]) throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient record was not found.");
    res.json({ patient: result.rows[0] });
  });

  router.patch("/:id", async (req, res) => {
    const id = parse(patientId, req.params.id);
    const input = parse(patientUpdate, req.body);
    const entries = Object.entries(input) as [keyof typeof fieldColumns, string][];
    const assignments = entries.map(([field], index) => `${fieldColumns[field]}=$${index + 1}`);
    const values = entries.map(([, value]) => value);
    const result = await pool.query(
      `UPDATE patients SET ${assignments.join(", ")},updated_at=now() WHERE id=$${values.length + 1} RETURNING ${columns}`,
      [...values, id]);
    if (!result.rows[0]) throw new HttpError(404, "PATIENT_NOT_FOUND", "Patient record was not found.");
    res.json({ patient: result.rows[0] });
  });
  return router;
}
