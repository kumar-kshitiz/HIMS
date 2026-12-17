import {Router} from 'express';
import type {Pool} from 'pg';
import {z} from 'zod';
import {HttpError} from './errors.ts';
import {escapeSearch} from './patient-validation.ts';
export function dashboardRoutes(pool:Pool){
 const router=Router();
 router.use((_req,res,next)=>{if(!['ADMIN','RECEPTION'].includes(res.locals.user.role))return next(new HttpError(403,'FORBIDDEN','Your role cannot view hospital reports.'));next();});
 router.get('/dashboard',async(_req,res)=>{
  const result=await pool.query(`SELECT (now() AT TIME ZONE 'UTC')::date::text AS date,
   (SELECT count(*)::text FROM patients) AS "totalPatients",
   (SELECT count(*)::text FROM appointments a JOIN doctor_slots s ON s.id=a.slot_id WHERE s.date=(now() AT TIME ZONE 'UTC')::date AND a.status<>'CANCELLED') AS "todayAppointments",
   (SELECT count(*)::text FROM beds WHERE status='OCCUPIED') AS "occupiedBeds",
   (SELECT count(*)::text FROM beds WHERE status='AVAILABLE') AS "availableBeds",
   (SELECT count(*)::text FROM admissions WHERE status='ADMITTED') AS "activeAdmissions",
   (SELECT coalesce(sum(balance_minor),0)::text FROM bill_balances WHERE balance_minor>0) AS "pendingMinor",
   (SELECT count(*)::text FROM bill_balances WHERE balance_minor>0) AS "unpaidBills"`);
  res.json(result.rows[0]);
 });
 router.get('/reports/dues',async(req,res)=>{
  const parsed=z.object({search:z.string().trim().max(100).default(''),status:z.enum(['UNPAID','PARTIAL']).optional(),page:z.coerce.number().int().min(1).max(1000000).default(1)}).strict().safeParse(req.query);
  if(!parsed.success)throw new HttpError(400,'VALIDATION_ERROR','Use a valid search, payment status and page number.');
  const q=parsed.data,values=['%'+escapeSearch(q.search)+'%',q.status??null],client=await pool.connect();
  try{
   await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const from=`FROM bill_balances b JOIN patients p ON p.id=b.patient_id WHERE b.balance_minor>0 AND (p.full_name ILIKE $1 OR p.uhid ILIKE $1 OR b.number ILIKE $1) AND ($2::text IS NULL OR b.status=$2)`;
   const totals=(await client.query('SELECT count(*)::text AS total,coalesce(sum(b.balance_minor),0)::text AS "pendingMinor" '+from,values)).rows[0];
   const total=Number(totals.total),totalPages=Math.max(1,Math.ceil(total/20)),page=Math.min(q.page,totalPages);
   const result=await client.query(`SELECT b.id,b.number,b.patient_id AS "patientId",p.full_name AS "patientName",p.uhid,b.admission_id AS "admissionId",b.created_at AS "createdAt",b.total_minor::text AS "totalMinor",b.paid_minor::text AS "paidMinor",b.balance_minor::text AS "balanceMinor",b.status ${from} ORDER BY b.balance_minor DESC,b.created_at,b.id LIMIT 20 OFFSET $3`,[...values,(page-1)*20]);
   await client.query('COMMIT');res.json({bills:result.rows,total,totalPages,page,pendingMinor:totals.pendingMinor});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 return router;
}
