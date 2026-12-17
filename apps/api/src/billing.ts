import {createHash,randomUUID} from 'node:crypto';
import {Router} from 'express';
import type {Pool} from 'pg';
import {z} from 'zod';
import {HttpError} from './errors.ts';
import {escapeSearch} from './patient-validation.ts';
const id=z.uuid();
const money=z.string().regex(/^\d{1,6}(\.\d{1,2})?$/,'Enter a positive amount with at most two decimal places.').transform(v=>{const [whole,fraction='']=v.split('.');return Number(whole)*100+Number(fraction.padEnd(2,'0'));}).refine(v=>v>0,'Amount must be greater than zero.');
const item=z.object({category:z.enum(['CONSULTATION','ROOM','MEDICINE','LAB','OTHER']),description:z.string().trim().min(1).max(200),quantity:z.number().int().min(1).max(9999),unitPrice:money}).strict();
const items=z.array(item).min(1).max(50);
function parse<T>(schema:z.ZodType<T>,value:unknown):T{const r=schema.safeParse(value);if(!r.success)throw new HttpError(400,'VALIDATION_ERROR',r.error.issues.map(i=>`${i.path.join('.')||'Details'}: ${i.message}`).join(' '));return r.data;}
const columns=`b.id,b.number,b.patient_id AS "patientId",p.full_name AS "patientName",p.uhid,b.admission_id AS "admissionId",b.created_at AS "createdAt",b.total_minor::text AS "totalMinor",b.paid_minor::text AS "paidMinor",b.balance_minor::text AS "balanceMinor",b.status`;
const maxTotal=100000000000;
export function billingRoutes(pool:Pool){
 const router=Router();
 router.use((_req,res,next)=>{if(!['ADMIN','RECEPTION'].includes(res.locals.user.role))return next(new HttpError(403,'FORBIDDEN','Your role cannot access billing.'));next();});
 router.get('/bills',async(req,res)=>{
  const q=parse(z.object({patientId:id.optional(),admissionId:id.optional(),status:z.enum(['UNPAID','PARTIAL','PAID']).optional(),search:z.string().trim().max(100).default(''),page:z.coerce.number().int().min(1).max(1000000).default(1)}).strict(),req.query);
  const values=[q.patientId??null,q.admissionId??null,q.status??null,'%'+escapeSearch(q.search)+'%'];
  const from=`FROM bill_balances b JOIN patients p ON p.id=b.patient_id WHERE ($1::uuid IS NULL OR b.patient_id=$1) AND ($2::uuid IS NULL OR b.admission_id=$2) AND ($3::text IS NULL OR b.status=$3) AND (p.full_name ILIKE $4 OR p.uhid ILIKE $4 OR b.number ILIKE $4)`;
  const total=Number((await pool.query('SELECT count(*) AS total '+from,values)).rows[0].total),totalPages=Math.max(1,Math.ceil(total/20)),page=Math.min(q.page,totalPages);
  res.json({bills:(await pool.query(`SELECT ${columns} ${from} ORDER BY b.created_at DESC,b.id LIMIT 20 OFFSET $5`,[...values,(page-1)*20])).rows,total,page,totalPages});
 });
 router.post('/bills',async(req,res)=>{
  const data=parse(z.object({requestId:id,patientId:id,admissionId:id.nullable(),items}).strict(),req.body);
  const hash=createHash('sha256').update(JSON.stringify({patientId:data.patientId,admissionId:data.admissionId,items:data.items})).digest('hex');
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[data.requestId]);
   const existing=await client.query('SELECT id,request_hash FROM bills WHERE id=$1',[data.requestId]);
   if(existing.rowCount){if(existing.rows[0].request_hash!==hash)throw new HttpError(409,'REQUEST_CONFLICT','This request was already used for a different bill.');await client.query('COMMIT');return void res.json({bill:{id:existing.rows[0].id}});}
   if(data.admissionId){const a=await client.query('SELECT patient_id,status FROM admissions WHERE id=$1 FOR UPDATE',[data.admissionId]);if(!a.rowCount||a.rows[0].patient_id!==data.patientId)throw new HttpError(400,'INVALID_ADMISSION','The admission must belong to the selected patient.');if(a.rows[0].status!=='ADMITTED')throw new HttpError(409,'ADMISSION_CLOSED','Cannot add a bill to a discharged admission.');}
   const total=data.items.reduce((sum,i)=>sum+i.quantity*i.unitPrice,0);if(total>maxTotal)throw new HttpError(400,'TOTAL_LIMIT','Bill total is too large.');
   await client.query('INSERT INTO bills(id,patient_id,admission_id,request_hash,created_by) VALUES($1,$2,$3,$4,$5)',[data.requestId,data.patientId,data.admissionId,hash,res.locals.user.id]);
   for(const i of data.items)await client.query('INSERT INTO bill_items(id,bill_id,category,description,quantity,unit_minor) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),data.requestId,i.category,i.description,i.quantity,i.unitPrice]);
   await client.query('COMMIT');res.status(201).json({bill:{id:data.requestId}});
  }catch(e){await client.query('ROLLBACK');const code=(e as {code?:string})?.code;if(code==='23505')throw new HttpError(409,'BILL_EXISTS','This admission already has a bill. Open it to add charges.');if(code==='23503')throw new HttpError(404,'NOT_FOUND','Patient or admission was not found.');throw e;}finally{client.release();}
 });
 router.get('/bills/:id',async(req,res)=>{
  const billId=parse(id,req.params.id),client=await pool.connect();
  try{
   await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const result=await client.query(`SELECT ${columns} FROM bill_balances b JOIN patients p ON p.id=b.patient_id WHERE b.id=$1`,[billId]);
   if(!result.rowCount)throw new HttpError(404,'NOT_FOUND','Bill was not found.');
   const lineItems=await client.query('SELECT id,category,description,quantity,unit_minor::text AS "unitMinor",(quantity::bigint*unit_minor)::text AS "totalMinor" FROM bill_items WHERE bill_id=$1 ORDER BY created_at,id',[billId]);
   const payments=await client.query('SELECT id,amount_minor::text AS "amountMinor",mode,reference,created_at AS "createdAt" FROM payments WHERE bill_id=$1 ORDER BY created_at,id',[billId]);
   const a=result.rows[0].admissionId?await client.query('SELECT status FROM admissions WHERE id=$1',[result.rows[0].admissionId]):null;
   await client.query('COMMIT');res.json({bill:result.rows[0],items:lineItems.rows,payments:payments.rows,canAddCharges:!a||a.rows[0]?.status==='ADMITTED'});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 router.post('/bills/:id/items',async(req,res)=>{
  const billId=parse(id,req.params.id),data=parse(z.object({items,expectedTotalMinor:z.string().regex(/^\d+$/)}).strict(),req.body),client=await pool.connect();
  try{
   await client.query('BEGIN');
   const info=await client.query('SELECT admission_id FROM bills WHERE id=$1',[billId]);if(!info.rowCount)throw new HttpError(404,'NOT_FOUND','Bill was not found.');
   if(info.rows[0].admission_id){const a=await client.query('SELECT status FROM admissions WHERE id=$1 FOR UPDATE',[info.rows[0].admission_id]);if(a.rows[0].status!=='ADMITTED')throw new HttpError(409,'ADMISSION_CLOSED','Charges cannot be added after discharge.');}
   await client.query('SELECT id FROM bills WHERE id=$1 FOR UPDATE',[billId]);
   const current=await client.query('SELECT total_minor::text AS total FROM bill_balances WHERE id=$1',[billId]);
   if(current.rows[0].total!==data.expectedTotalMinor)throw new HttpError(409,'STALE_BILL','The bill changed. Reload before adding charges.');
   if(Number(current.rows[0].total)+data.items.reduce((sum,i)=>sum+i.quantity*i.unitPrice,0)>maxTotal)throw new HttpError(400,'TOTAL_LIMIT','Bill total is too large.');
   for(const i of data.items)await client.query('INSERT INTO bill_items(id,bill_id,category,description,quantity,unit_minor) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),billId,i.category,i.description,i.quantity,i.unitPrice]);
   await client.query('COMMIT');res.status(201).json({bill:{id:billId}});
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 });
 router.post('/bills/:id/payments',async(req,res)=>{
  const billId=parse(id,req.params.id),data=parse(z.object({requestId:id,amount:money,mode:z.enum(['CASH','CARD','UPI','BANK_TRANSFER']),reference:z.string().trim().max(150)}).strict(),req.body),client=await pool.connect();
  try{
   await client.query('BEGIN');
   const bill=await client.query('SELECT id FROM bills WHERE id=$1 FOR UPDATE',[billId]);if(!bill.rowCount)throw new HttpError(404,'NOT_FOUND','Bill was not found.');
   const previous=await client.query('SELECT * FROM payments WHERE id=$1',[data.requestId]);
   if(previous.rowCount){const p=previous.rows[0];if(p.bill_id!==billId||Number(p.amount_minor)!==data.amount||p.mode!==data.mode||p.reference!==data.reference)throw new HttpError(409,'REQUEST_CONFLICT','This payment request was already used with different details.');await client.query('COMMIT');return void res.json({payment:{id:p.id}});}
   const totals=await client.query('SELECT balance_minor FROM bill_balances WHERE id=$1',[billId]);
   if(data.amount>Number(totals.rows[0].balance_minor))throw new HttpError(409,'OVERPAYMENT','Payment exceeds the remaining balance. Refresh the bill.');
   await client.query('INSERT INTO payments(id,bill_id,amount_minor,mode,reference,recorded_by) VALUES($1,$2,$3,$4,$5,$6)',[data.requestId,billId,data.amount,data.mode,data.reference,res.locals.user.id]);
   await client.query('COMMIT');res.status(201).json({payment:{id:data.requestId}});
  }catch(e){await client.query('ROLLBACK');if((e as {code?:string})?.code==='23505')throw new HttpError(409,'REQUEST_CONFLICT','This payment request was already recorded. Refresh the bill.');throw e;}finally{client.release();}
 });
 return router;
}
