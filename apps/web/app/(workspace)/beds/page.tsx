import Link from 'next/link';
import {apiGet,ApiError} from '../../../lib/api';
import {getAuth} from '../../../lib/auth';
import type {Ward,Room,Bed} from '../../../lib/admissions';
import {FacilityForm,BedCard} from '../../../components/admissions';
import {PatientError} from '../../../components/patient-error';
export default async function BedsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const query=await searchParams,params=new URLSearchParams();for(const key of ['wardId','status'])if(typeof query[key]==='string'&&query[key])params.set(key,query[key]);
 let wards:Ward[],rooms:Room[],beds:Bed[];
 try{[{wards},{rooms},{beds}]=await Promise.all([apiGet<{wards:Ward[]}>('/api/wards'),apiGet<{rooms:Room[]}>('/api/rooms'),apiGet<{beds:Bed[]}>('/api/beds?'+params)]);}catch(e){if(e instanceof ApiError)return <PatientError message={e.message} href="/beds"/>;throw e;}
 const admin=(await getAuth()).user?.role==='ADMIN';
 const input='mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm';
 return <><h1 className="text-3xl font-semibold">Wards, rooms and beds</h1><p className="mt-3 text-sm text-slate-600">Available, occupied, cleaning and maintenance status for every bed.</p>{admin&&<div className="mt-7 grid gap-4 lg:grid-cols-3">{(['wards','rooms','beds'] as const).map(kind=><FacilityForm key={kind} kind={kind} wards={wards} rooms={rooms}/>)}</div>}<section className="mt-8"><h2 className="text-lg font-semibold">Bed availability</h2><form className="my-5 grid items-end gap-4 sm:grid-cols-3"><label className="text-sm font-medium">Ward<select name="wardId" defaultValue={params.get('wardId')??''} className={input}><option value="">All wards</option>{wards.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label><label className="text-sm font-medium">Status<select name="status" defaultValue={params.get('status')??''} className={input}><option value="">All statuses</option>{['AVAILABLE','OCCUPIED','CLEANING','MAINTENANCE'].map(s=><option key={s} value={s}>{s.toLowerCase()}</option>)}</select></label><div className="flex items-center gap-3"><button className="rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white">Filter</button><Link href="/beds" className="text-sm text-teal-700">Reset</Link></div></form><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{beds.map(b=><BedCard key={b.id} bed={b} admin={admin}/>)}{!beds.length&&<p className="rounded-xl border border-slate-200 bg-white p-5 text-sm">No beds match these filters. Admin can create a ward, room and bed above.</p>}</div></section></>;
}
