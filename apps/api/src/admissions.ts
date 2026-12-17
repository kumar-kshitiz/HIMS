import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { RequestHandler } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import { HttpError } from './errors.ts';
import { escapeSearch } from './patient-validation.ts';

const id=z.uuid();
const name=z.string().trim().min(1).max(100);
function parse<T>(schema:z.ZodType<T>,value:unknown):T {
 const result=schema.safeParse(value);
 if(!result.success) throw new HttpError(400,'VALIDATION_ERROR',result.error.issues.map(i=>`${i.path.join('.')||'Details'}: ${i.message}`).join(' '));
 return result.data;
}
function databaseError(error:unknown):never {
 const code=(error as {code?:string})?.code;
 if(code==='23505') throw new HttpError(409,'CONFLICT','This name already exists, or the patient/bed already has an active admission. Refresh and check the records.');
 if(code==='23503') throw new HttpError(404,'NOT_FOUND','The selected patient, doctor, ward, room or bed was not found.');
 throw error;
}
const admissionColumns=`a.id,a.patient_id AS "patientId",p.full_name AS "patientName",p.uhid,
 a.doctor_id AS "doctorId",d.name AS "doctorName",a.bed_id AS "bedId",b.name AS "bedName",
 r.name AS "roomName",w.name AS "wardName",a.reason,a.admitted_at AS "admittedAt",a.status`;
const admissionJoins=`FROM admissions a JOIN patients p ON p.id=a.patient_id JOIN doctors d ON d.id=a.doctor_id
 JOIN beds b ON b.id=a.bed_id JOIN rooms r ON r.id=b.room_id JOIN wards w ON w.id=r.ward_id`;
export function admissionRoutes(pool:Pool) {
 const router=Router();
 router.use((_req,res,next)=>{if(!['ADMIN','RECEPTION'].includes(res.locals.user.role))return next(new HttpError(403,'FORBIDDEN','Your role cannot access admissions.'));next();});
 const admin:RequestHandler=(_req,res,next)=>{if(res.locals.user.role!=='ADMIN')return next(new HttpError(403,'FORBIDDEN','Only Admin can manage wards, rooms and beds.'));next();};
 router.get('/wards',async(_req,res)=>res.json({wards:(await pool.query('SELECT id,name FROM wards ORDER BY name,id')).rows}));
 router.post('/wards',admin,async(req,res)=>{
  const p=parse(z.object({name}).strict(),req.body);
  try{res.status(201).json({ward:(await pool.query('INSERT INTO wards(id,name) VALUES($1,$2) RETURNING *',[randomUUID(),p.name])).rows[0]});}catch(e){databaseError(e);}
 });
 router.get('/rooms',async(_req,res)=>res.json({rooms:(await pool.query('SELECT r.id,r.name,r.ward_id AS "wardId",w.name AS "wardName" FROM rooms r JOIN wards w ON w.id=r.ward_id ORDER BY w.name,r.name,r.id')).rows}));
 router.post('/rooms',admin,async(req,res)=>{
  const p=parse(z.object({wardId:id,name}).strict(),req.body);
  try{res.status(201).json({room:(await pool.query('INSERT INTO rooms(id,ward_id,name) VALUES($1,$2,$3) RETURNING id',[randomUUID(),p.wardId,p.name])).rows[0]});}catch(e){databaseError(e);}
 });
 router.get('/beds',async(req,res)=>{
  const q=parse(z.object({status:z.enum(['AVAILABLE','OCCUPIED','CLEANING','MAINTENANCE']).optional(),wardId:id.optional()}).strict(),req.query);
  const result=await pool.query(`SELECT b.id,b.name,b.status,b.room_id AS "roomId",r.name AS "roomName",w.id AS "wardId",w.name AS "wardName"
   FROM beds b JOIN rooms r ON r.id=b.room_id JOIN wards w ON w.id=r.ward_id
   WHERE ($1::text IS NULL OR b.status=$1) AND ($2::uuid IS NULL OR w.id=$2) ORDER BY w.name,r.name,b.name,b.id`,[q.status??null,q.wardId??null]);
  res.json({beds:result.rows});
 });
 router.post('/beds',admin,async(req,res)=>{
  const p=parse(z.object({roomId:id,name}).strict(),req.body);
  try{res.status(201).json({bed:(await pool.query('INSERT INTO beds(id,room_id,name) VALUES($1,$2,$3) RETURNING id',[randomUUID(),p.roomId,p.name])).rows[0]});}catch(e){databaseError(e);}
 });
 router.patch('/beds/:id/status',admin,async(req,res)=>{
  const bedId=parse(id,req.params.id),p=parse(z.object({status:z.enum(['AVAILABLE','CLEANING','MAINTENANCE'])}).strict(),req.body);
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   const bed=await client.query('SELECT status FROM beds WHERE id=$1 FOR UPDATE',[bedId]);
   if(!bed.rowCount)throw new HttpError(404,'NOT_FOUND','Bed was not found.');
   const occupied=await client.query("SELECT 1 FROM admissions WHERE bed_id=$1 AND status='ADMITTED'",[bedId]);
   if(bed.rows[0].status==='OCCUPIED'||occupied.rowCount)throw new HttpError(409,'BED_OCCUPIED','An occupied bed can only be released through discharge.');
   await client.query('UPDATE beds SET status=$2 WHERE id=$1',[bedId,p.status]);
   await client.query('COMMIT');res.json({bed:{id:bedId,status:p.status}});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 router.post('/admissions',async(req,res)=>{
  const p=parse(z.object({patientId:id,doctorId:id,bedId:id,reason:z.string().trim().min(1).max(3000)}).strict(),req.body);
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   // Every bed state change takes this lock before checking occupancy.
   const bed=await client.query('SELECT status FROM beds WHERE id=$1 FOR UPDATE',[p.bedId]);
   if(!bed.rowCount)throw new HttpError(404,'NOT_FOUND','Bed was not found.');
   if(bed.rows[0].status!=='AVAILABLE')throw new HttpError(409,'BED_UNAVAILABLE','This bed is no longer available. Refresh and choose another bed.');
   const result=await client.query('INSERT INTO admissions(id,patient_id,doctor_id,bed_id,reason,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[randomUUID(),p.patientId,p.doctorId,p.bedId,p.reason,res.locals.user.id]);
   await client.query("UPDATE beds SET status='OCCUPIED' WHERE id=$1",[p.bedId]);
   await client.query('COMMIT');res.status(201).json({admission:result.rows[0]});
  }catch(e){await client.query('ROLLBACK');databaseError(e);}finally{client.release();}
 });
 router.get('/admissions',async(req,res)=>{
  const q=parse(z.object({patientId:id.optional(),status:z.enum(['ADMITTED','DISCHARGED']).optional(),search:z.string().trim().max(100).default(''),page:z.coerce.number().int().min(1).max(1000000).default(1)}).strict(),req.query);
  const values=[q.patientId??null,q.status??null,'%'+escapeSearch(q.search)+'%'];
  const where=` WHERE ($1::uuid IS NULL OR a.patient_id=$1) AND ($2::text IS NULL OR a.status=$2) AND (p.full_name ILIKE $3 OR p.uhid ILIKE $3)`;
  const total=Number((await pool.query('SELECT count(*) AS total '+admissionJoins+where,values)).rows[0].total);
  const totalPages=Math.max(1,Math.ceil(total/20)),page=Math.min(q.page,totalPages);
  const result=await pool.query(`SELECT ${admissionColumns} ${admissionJoins} ${where} ORDER BY a.admitted_at DESC,a.id LIMIT 20 OFFSET $4`,[...values,(page-1)*20]);
  res.json({admissions:result.rows,total,page,totalPages});
 });
 router.get('/admissions/:id',async(req,res)=>{
  const admissionId=parse(id,req.params.id);
  const result=await pool.query(`SELECT ${admissionColumns} ${admissionJoins} WHERE a.id=$1`,[admissionId]);
  if(!result.rowCount)throw new HttpError(404,'NOT_FOUND','Admission was not found.');
  res.json({admission:result.rows[0]});
 });
 return router;
}
