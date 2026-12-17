import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { RequestHandler } from "express";
import type { Pool } from "pg";
import { z } from "zod";
import { HttpError } from "./errors.ts";
const id = z.uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => v >= "0001-01-01" && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v, "Enter a valid date.");
const time = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, "Choose a half-hour slot.");
const profile = z.object({ name:z.string().trim().min(2).max(150), department:z.string().trim().min(2).max(100), speciality:z.string().trim().min(2).max(100) }).strict();
const statuses = ["BOOKED","CONFIRMED","CHECKED_IN","COMPLETED","CANCELLED"] as const;
function parse<T>(schema:z.ZodType<T>,input:unknown):T {
 const r=schema.safeParse(input);
 if(!r.success) throw new HttpError(400,"VALIDATION_ERROR",r.error.issues.map(i=>`${i.path.join('.') || 'Details'}: ${i.message}`).join(' '));
 return r.data;
}
function databaseError(error:unknown):never {
 const code=(error as {code?:string})?.code;
 if(code==='23505') throw new HttpError(409,'SLOT_UNAVAILABLE','This slot already exists or has just been booked. Refresh and choose another slot.');
 if(code==='23503') throw new HttpError(404,'NOT_FOUND','The selected patient or doctor was not found.');
 throw error;
}
export function schedulingRoutes(pool:Pool) {
 const router=Router();
 router.use((_req,res,next)=>{ if(!['ADMIN','RECEPTION'].includes(res.locals.user.role)) return next(new HttpError(403,'FORBIDDEN','Your role cannot access appointments.')); next(); });
 const admin:RequestHandler=(_req,res,next)=>{ if(res.locals.user.role!=='ADMIN') return next(new HttpError(403,'FORBIDDEN','Only Admin can manage doctors and availability.')); next(); };
 router.get('/doctors',async(_req,res)=>{res.json({doctors:(await pool.query('SELECT * FROM doctors ORDER BY name,id')).rows});});
 router.post('/doctors',admin,async(req,res)=>{
  const p=parse(profile,req.body);
  const r=await pool.query('INSERT INTO doctors(id,name,department,speciality) VALUES($1,$2,$3,$4) RETURNING *',[randomUUID(),p.name,p.department,p.speciality]);
  res.status(201).json({doctor:r.rows[0]});
 });
 router.patch('/doctors/:id',admin,async(req,res)=>{
  const doctorId=parse(id,req.params.id),p=parse(profile,req.body);
  const r=await pool.query('UPDATE doctors SET name=$2,department=$3,speciality=$4 WHERE id=$1 RETURNING *',[doctorId,p.name,p.department,p.speciality]);
  if(!r.rowCount) throw new HttpError(404,'NOT_FOUND','Doctor was not found.');
  res.json({doctor:r.rows[0]});
 });
 router.post('/doctors/:id/slots',admin,async(req,res)=>{
  const doctorId=parse(id,req.params.id),p=parse(z.object({date,time}).strict(),req.body);
  try {
   const r=await pool.query('INSERT INTO doctor_slots(id,doctor_id,date,time) SELECT $1,$2,$3,$4 WHERE $3::date >= CURRENT_DATE RETURNING id',[randomUUID(),doctorId,p.date,p.time]);
   if(!r.rowCount) throw new HttpError(400,'PAST_DATE','Choose today or a future date.');
   res.status(201).json({slot:r.rows[0]});
  } catch(e){databaseError(e);}
 });
 router.get('/slots',async(req,res)=>{
  const q=parse(z.object({doctorId:id,date}).strict(),req.query);
  const r=await pool.query(`SELECT s.id,s.date::text,to_char(s.time,'HH24:MI') AS time,
   NOT EXISTS(SELECT 1 FROM appointments a WHERE a.slot_id=s.id AND a.status <> 'CANCELLED') AS available
   FROM doctor_slots s WHERE s.doctor_id=$1 AND s.date=$2 ORDER BY s.time`,[q.doctorId,q.date]);
  res.json({slots:r.rows});
 });
 router.post('/appointments',async(req,res)=>{
  const p=parse(z.object({patientId:id,slotId:id}).strict(),req.body);
  try {
   const r=await pool.query(`INSERT INTO appointments(id,patient_id,slot_id,department)
    SELECT $1,$2,s.id,d.department FROM doctor_slots s JOIN doctors d ON d.id=s.doctor_id
    WHERE s.id=$3 AND s.date >= CURRENT_DATE RETURNING id,status`,[randomUUID(),p.patientId,p.slotId]);
   if(!r.rowCount) throw new HttpError(400,'INVALID_SLOT','Choose an available slot for today or a future date.');
   res.status(201).json({appointment:r.rows[0]});
  } catch(e){databaseError(e);}
 });
 router.get('/appointments',async(req,res)=>{
  const q=parse(z.object({patientId:id.optional(),doctorId:id.optional(),date:date.optional(),status:z.enum(statuses).optional(),page:z.coerce.number().int().min(1).max(1000000).default(1)}).strict(),req.query);
  const values=[q.patientId??null,q.doctorId??null,q.date??null,q.status??null];
  const from=`FROM appointments a JOIN patients p ON p.id=a.patient_id JOIN doctor_slots s ON s.id=a.slot_id JOIN doctors d ON d.id=s.doctor_id
   WHERE ($1::uuid IS NULL OR p.id=$1) AND ($2::uuid IS NULL OR d.id=$2) AND ($3::date IS NULL OR s.date=$3) AND ($4::text IS NULL OR a.status=$4)`;
  const total=Number((await pool.query('SELECT count(*) AS total '+from,values)).rows[0].total);
  const totalPages=Math.max(1,Math.ceil(total/20)),page=Math.min(q.page,totalPages);
  const r=await pool.query(`SELECT a.id,a.status,a.department,EXISTS(SELECT 1 FROM consultations c WHERE c.appointment_id=a.id) AS "hasConsultation",p.id AS "patientId",p.full_name AS "patientName",p.uhid,d.id AS "doctorId",d.name AS "doctorName",s.date::text,to_char(s.time,'HH24:MI') AS time ${from} ORDER BY s.date DESC,s.time DESC,a.id LIMIT 20 OFFSET $5`,[...values,(page-1)*20]);
  res.json({appointments:r.rows,total,page,totalPages});
 });
 router.patch('/appointments/:id/status',async(req,res)=>{
  const appointmentId=parse(id,req.params.id),p=parse(z.object({status:z.enum(statuses)}).strict(),req.body);
  const client=await pool.connect();
  try {
   await client.query('BEGIN');
   const r=await client.query('SELECT status FROM appointments WHERE id=$1 FOR UPDATE',[appointmentId]);
   if(!r.rowCount) throw new HttpError(404,'NOT_FOUND','Appointment was not found.');
   const current=r.rows[0].status as string;
   const transitions:Record<string,string[]>={BOOKED:['CONFIRMED','CHECKED_IN','CANCELLED'],CONFIRMED:['CHECKED_IN','CANCELLED'],CHECKED_IN:['COMPLETED','CANCELLED'],COMPLETED:[],CANCELLED:[]};
   if(p.status!==current&&!transitions[current].includes(p.status)) throw new HttpError(409,'INVALID_STATUS','This status change is no longer available. Refresh the appointment list.');
   const hasConsultation = (await client.query('SELECT 1 FROM consultations WHERE appointment_id=$1',[appointmentId])).rowCount !== 0;
   if(p.status==='COMPLETED' && current!=='COMPLETED' && !hasConsultation) throw new HttpError(409,'CONSULTATION_REQUIRED','Record the consultation before completing this appointment.');
   if(p.status==='CANCELLED' && hasConsultation) throw new HttpError(409,'CONSULTATION_EXISTS','A consultation has been recorded. Complete this visit instead of cancelling it.');
   await client.query('UPDATE appointments SET status=$2,updated_at=now() WHERE id=$1',[appointmentId,p.status]);
   await client.query('COMMIT'); res.json({appointment:{id:appointmentId,status:p.status}});
  } catch(e){await client.query('ROLLBACK');throw e;} finally{client.release();}
 });
 return router;
}
