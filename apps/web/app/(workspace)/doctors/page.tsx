import { apiGet, ApiError } from '../../../lib/api';
import { getAuth } from '../../../lib/auth';
import type { Doctor } from '../../../lib/scheduling';
import { DoctorEditor, DoctorCard } from '../../../components/scheduling';
import { PatientError } from '../../../components/patient-error';
export default async function DoctorsPage(){
 let doctors:Doctor[];
 try{doctors=(await apiGet<{doctors:Doctor[]}>('/api/doctors')).doctors;}catch(e){if(e instanceof ApiError)return <PatientError message={e.message} href="/doctors"/>;throw e;}
 const admin=(await getAuth()).user?.role==='ADMIN';
 return <><h1 className="text-3xl font-semibold">Doctors</h1><p className="mt-3 text-sm text-slate-600">Profiles and 30-minute availability slots. Times use the hospital's local clock.</p><div className="mt-7 space-y-6">{admin&&<DoctorEditor/>}{!doctors.length&&<p className="rounded-xl border border-slate-200 bg-white p-6">No doctors yet. An Admin can add a doctor and availability.</p>}{doctors.map(d=><DoctorCard key={d.id} doctor={d} admin={admin}/>)}</div></>;
}
