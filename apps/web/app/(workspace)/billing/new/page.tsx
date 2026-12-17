import Link from 'next/link';
import {apiGet,ApiError} from '../../../../lib/api';
import type {Patient} from '../../../../lib/patients';
import type {Admission} from '../../../../lib/admissions';
import type {BillList} from '../../../../lib/billing';
import {BillEditor} from '../../../../components/billing';
import {PatientError} from '../../../../components/patient-error';
export default async function NewBillPage({searchParams}:{searchParams:Promise<{patientId?:string;admissionId?:string}>}){
 const query=await searchParams;let patient:Patient,admission:Admission|undefined;
 try{
  if(query.admissionId){admission=(await apiGet<{admission:Admission}>('/api/admissions/'+encodeURIComponent(query.admissionId))).admission;const existing=await apiGet<BillList>('/api/bills?admissionId='+admission.id);if(existing.bills.length)return <><h1 className="text-2xl font-semibold">Admission bill already exists</h1><Link href={'/billing/'+existing.bills[0].id} className="mt-4 inline-block text-teal-700 underline">Open bill to add charges or record payments</Link></>;if(admission.status!=='ADMITTED')return <p>This admission is discharged. A new bill cannot be created.</p>;}
  const patientId=admission?.patientId??query.patientId;if(!patientId)return <><p>Select a patient or admission first.</p><Link href="/patients" className="text-teal-700 underline">Patient directory</Link></>;
  patient=(await apiGet<{patient:Patient}>('/api/patients/'+encodeURIComponent(patientId))).patient;
 }catch(e){if(e instanceof ApiError)return <PatientError message={e.message} href="/billing"/>;throw e;}
 return <><Link href={admission?'/admissions/'+admission.id:'/patients/'+patient.id} className="text-sm font-medium text-teal-700">← {admission?'Admission':'Patient'}</Link><h1 className="mt-6 text-3xl font-semibold">New bill</h1>{admission&&<p className="mt-3 text-sm text-slate-600">Admission: {admission.wardName} / {admission.roomName} / {admission.bedName}</p>}<BillEditor patient={patient} admissionId={admission?.id}/></>;
}
