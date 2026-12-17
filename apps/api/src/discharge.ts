import {Router} from 'express';
import type {Pool} from 'pg';
import {z} from 'zod';
import {HttpError} from './errors.ts';
const id=z.uuid();
const version=z.number().int().min(0).max(2147483646);
const input=z.object({diagnosis:z.string().trim().min(1).max(3000),summary:z.string().trim().min(1).max(5000),advice:z.string().trim().min(1).max(3000),followUp:z.string().trim().min(1).max(2000),version}).strict();
function parse<T>(schema:z.ZodType<T>,value:unknown):T{const r=schema.safeParse(value);if(!r.success)throw new HttpError(400,'VALIDATION_ERROR',r.error.issues.map(i=>`${i.path.join('.')||'Details'}: ${i.message}`).join(' '));return r.data;}
const columns=`diagnosis,summary,advice,follow_up AS "followUp",version,updated_at AS "updatedAt",discharged_at AS "dischargedAt",final_bill_id AS "finalBillId"`;
export function dischargeRoutes(pool:Pool){
 const router=Router();
 router.use((_req,res,next)=>{if(!['ADMIN','RECEPTION'].includes(res.locals.user.role))return next(new HttpError(403,'FORBIDDEN','Your role cannot access discharge records.'));next();});
 router.get('/admissions/:id/discharge',async(req,res)=>{
  const admissionId=parse(id,req.params.id),client=await pool.connect();
  try{
   await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const admission=await client.query('SELECT status FROM admissions WHERE id=$1',[admissionId]);if(!admission.rowCount)throw new HttpError(404,'NOT_FOUND','Admission was not found.');
   const summary=await client.query(`SELECT ${columns} FROM discharge_summaries WHERE admission_id=$1`,[admissionId]);
   const bill=await client.query('SELECT id,number,total_minor::text AS "totalMinor",paid_minor::text AS "paidMinor",balance_minor::text AS "balanceMinor",status FROM bill_balances WHERE admission_id=$1',[admissionId]);
   await client.query('COMMIT');res.json({summary:summary.rows[0]??null,bill:bill.rows[0]??null,status:admission.rows[0].status});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 router.put('/admissions/:id/discharge',async(req,res)=>{
  if(res.locals.user.role!=='ADMIN')throw new HttpError(403,'FORBIDDEN','Only Admin can prepare the clinical discharge summary.');
  const admissionId=parse(id,req.params.id),data=parse(input,req.body),client=await pool.connect();
  try{
   await client.query('BEGIN');
   const a=await client.query('SELECT status FROM admissions WHERE id=$1 FOR UPDATE',[admissionId]);if(!a.rowCount)throw new HttpError(404,'NOT_FOUND','Admission was not found.');
   if(a.rows[0].status!=='ADMITTED')throw new HttpError(409,'ADMISSION_CLOSED','Completed discharge records are read-only.');
   const current=await client.query('SELECT version FROM discharge_summaries WHERE admission_id=$1',[admissionId]);
   if((current.rows[0]?.version??0)!==data.version)throw new HttpError(409,'STALE_SUMMARY','The summary changed. Reload before editing.');
   const saved=await client.query(`INSERT INTO discharge_summaries(admission_id,diagnosis,summary,advice,follow_up,prepared_by)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(admission_id) DO UPDATE SET diagnosis=EXCLUDED.diagnosis,
    summary=EXCLUDED.summary,advice=EXCLUDED.advice,follow_up=EXCLUDED.follow_up,prepared_by=EXCLUDED.prepared_by,
    version=discharge_summaries.version+1,updated_at=now() RETURNING ${columns}`,[admissionId,data.diagnosis,data.summary,data.advice,data.followUp,res.locals.user.id]);
   await client.query('COMMIT');res.json({summary:saved.rows[0]});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 router.post('/admissions/:id/discharge/complete',async(req,res)=>{
  const admissionId=parse(id,req.params.id),data=parse(z.object({version,billId:id,expectedTotalMinor:z.string().regex(/^\d{1,12}$/)}).strict(),req.body),client=await pool.connect();
  try{
   await client.query('BEGIN');
   // Same admission -> bill lock order as charge creation/appending.
   const a=await client.query('SELECT status,bed_id FROM admissions WHERE id=$1 FOR UPDATE',[admissionId]);if(!a.rowCount)throw new HttpError(404,'NOT_FOUND','Admission was not found.');
   const summary=await client.query(`SELECT ${columns} FROM discharge_summaries WHERE admission_id=$1`,[admissionId]);
   if(a.rows[0].status==='DISCHARGED'){
    if(!summary.rowCount||summary.rows[0].version!==data.version||summary.rows[0].finalBillId!==data.billId)throw new HttpError(409,'ADMISSION_CLOSED','This admission has already been discharged. Reload the record.');
    await client.query('COMMIT');return void res.json({summary:summary.rows[0]});
   }
   if(!summary.rowCount)throw new HttpError(409,'SUMMARY_REQUIRED','An Admin must prepare the clinical summary first.');
   if(summary.rows[0].version!==data.version)throw new HttpError(409,'STALE_SUMMARY','The summary changed. Reload and review it before discharge.');
   const bill=await client.query('SELECT id FROM bills WHERE admission_id=$1 FOR UPDATE',[admissionId]);
   if(!bill.rowCount)throw new HttpError(409,'BILL_REQUIRED','Create and settle the admission bill before discharge.');
   const balance=await client.query('SELECT total_minor::text AS total,balance_minor::text AS balance FROM bill_balances WHERE id=$1',[bill.rows[0].id]);
   if(bill.rows[0].id!==data.billId||balance.rows[0].total!==data.expectedTotalMinor)throw new HttpError(409,'STALE_BILL','The bill changed. Reload and review the final bill.');
   if(balance.rows[0].balance!=='0')throw new HttpError(409,'OUTSTANDING_DUES','Discharge is blocked until the admission bill is fully paid.');
   const bed=await client.query('SELECT status FROM beds WHERE id=$1 FOR UPDATE',[a.rows[0].bed_id]);
   if(bed.rows[0]?.status!=='OCCUPIED')throw new HttpError(409,'BED_CONFLICT','Bed allocation changed. Refresh the admission before discharge.');
   const completed=await client.query(`UPDATE discharge_summaries SET discharged_at=now(),discharged_by=$2,final_bill_id=$3 WHERE admission_id=$1 RETURNING ${columns}`,[admissionId,res.locals.user.id,bill.rows[0].id]);
   await client.query("UPDATE admissions SET status='DISCHARGED' WHERE id=$1",[admissionId]);
   await client.query("UPDATE beds SET status='AVAILABLE' WHERE id=$1",[a.rows[0].bed_id]);
   await client.query('COMMIT');res.json({summary:completed.rows[0]});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 return router;
}
