import Link from 'next/link';
import {notFound} from 'next/navigation';
import {apiGet,ApiError} from '../../../../lib/api';
import type {Admission} from '../../../../lib/admissions';
import {PatientError} from '../../../../components/patient-error';
export default async function AdmissionPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;let a:Admission;
 try{a=(await apiGet<{admission:Admission}>('/api/admissions/'+encodeURIComponent(id))).admission;}catch(e){if(e instanceof ApiError&&[400,404].includes(e.status))notFound();if(e instanceof ApiError)return <PatientError message={e.message} href={'/admissions/'+encodeURIComponent(id)}/>;throw e;}
 return <><Link href="/admissions" className="text-sm font-medium text-teal-700">← Admissions</Link><h1 className="mt-6 text-3xl font-semibold">Admission details</h1><section className="mt-6 rounded-xl border border-slate-200 bg-white p-6"><div className="flex flex-wrap justify-between gap-3"><Link href={'/patients/'+a.patientId} className="wrap-anywhere text-lg font-semibold text-teal-800">{a.patientName} · {a.uhid}</Link><span className="rounded bg-slate-100 px-3 py-1 text-sm">{a.status.toLowerCase()}</span></div><dl className="mt-6 grid gap-6 sm:grid-cols-2">{[['Admitting doctor',a.doctorName],['Ward',a.wardName],['Room',a.roomName],['Bed',a.bedName],['Admission time (UTC)',new Date(a.admittedAt).toLocaleString('en-GB',{timeZone:'UTC'})],['Reason for admission',a.reason]].map(([label,value])=><div key={label}><dt className="text-sm font-medium text-slate-500">{label}</dt><dd className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-6">{value}</dd></div>)}</dl></section></>;
}
