import { Router } from "express";
import type { Pool } from "pg";
import { z } from "zod";
import { HttpError } from "./errors.ts";

const prescription = z.object({
  medicine: z.string().trim().min(1).max(150),
  dosage: z.string().trim().min(1).max(100),
  frequency: z.string().trim().min(1).max(100),
  duration: z.string().trim().min(1).max(100),
  instructions: z.string().trim().max(300),
}).strict();
const input = z.object({
  symptoms: z.string().trim().min(1).max(3000),
  diagnosis: z.string().trim().min(1).max(3000),
  notes: z.string().trim().max(5000),
  advice: z.string().trim().max(3000),
  prescriptions: z.array(prescription).max(20),
  version: z.number().int().min(0).max(2147483646),
  complete: z.boolean(),
}).strict();
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join(".") || "form"] ??= issue.message;
  throw new HttpError(400, "VALIDATION_ERROR", "Check the consultation details.", fields);
}
const columns = `symptoms, diagnosis, notes, advice, prescriptions, version,
  created_at AS "createdAt", updated_at AS "updatedAt", recorded_by AS "recordedBy"`;

export function consultationRoutes(pool: Pool) {
  const router = Router();
  router.use((_req, res, next) => {
    if (!["ADMIN", "RECEPTION"].includes(res.locals.user.role)) return next(new HttpError(403, "FORBIDDEN", "Your role cannot view consultations."));
    next();
  });
  router.get("/appointments/:id/consultation", async (req, res) => {
    const appointmentId = parse(z.uuid(), req.params.id);
    const result = await pool.query(`SELECT a.id,a.status,a.department,p.id AS "patientId",p.full_name AS "patientName",p.uhid,
      d.id AS "doctorId",d.name AS "doctorName",s.date::text,to_char(s.time,'HH24:MI') AS time,
      (SELECT row_to_json(c) FROM (SELECT ${columns} FROM consultations WHERE appointment_id=a.id) c) AS consultation
      FROM appointments a JOIN patients p ON p.id=a.patient_id JOIN doctor_slots s ON s.id=a.slot_id
      JOIN doctors d ON d.id=s.doctor_id WHERE a.id=$1`, [appointmentId]);
    if (!result.rowCount) throw new HttpError(404, "NOT_FOUND", "Appointment was not found.");
    const { consultation, ...appointment } = result.rows[0];
    res.json({ appointment, consultation });
  });
  router.put("/appointments/:id/consultation", async (req, res) => {
    if (res.locals.user.role !== "ADMIN") throw new HttpError(403, "FORBIDDEN", "Only Admin can record clinical details.");
    const appointmentId = parse(z.uuid(), req.params.id);
    const data = parse(input, req.body);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Status changes lock this same row, keeping completion/cancellation and note saving consistent.
      const appointment = await client.query("SELECT status FROM appointments WHERE id=$1 FOR UPDATE", [appointmentId]);
      if (!appointment.rowCount) throw new HttpError(404, "NOT_FOUND", "Appointment was not found.");
      if (appointment.rows[0].status !== "CHECKED_IN") throw new HttpError(409, "INVALID_STATUS", "Consultations can only be saved for checked-in appointments. Completed consultations are read-only.");
      const existing = await client.query("SELECT version FROM consultations WHERE appointment_id=$1", [appointmentId]);
      if ((existing.rows[0]?.version ?? 0) !== data.version) throw new HttpError(409, "STALE_RECORD", "This consultation was updated elsewhere. Reload before editing again.");
      const saved = await client.query(`INSERT INTO consultations
        (appointment_id,symptoms,diagnosis,notes,advice,prescriptions,recorded_by)
        VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)
        ON CONFLICT(appointment_id) DO UPDATE SET symptoms=EXCLUDED.symptoms,diagnosis=EXCLUDED.diagnosis,
        notes=EXCLUDED.notes,advice=EXCLUDED.advice,prescriptions=EXCLUDED.prescriptions,
        recorded_by=EXCLUDED.recorded_by,version=consultations.version+1,updated_at=now()
        RETURNING ${columns}`, [appointmentId,data.symptoms,data.diagnosis,data.notes,data.advice,JSON.stringify(data.prescriptions),res.locals.user.id]);
      if (data.complete) await client.query("UPDATE appointments SET status='COMPLETED',updated_at=now() WHERE id=$1", [appointmentId]);
      await client.query("COMMIT");
      res.json({ consultation: saved.rows[0], status: data.complete ? "COMPLETED" : "CHECKED_IN" });
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
  });
  return router;
}
