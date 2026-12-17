import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError,apiGet } from '../../../../../lib/api';
import { getAuth } from '../../../../../lib/auth';
import { statusLabel } from '../../../../../lib/scheduling';
import type { ConsultationDetails } from '../../../../../lib/consultations';
import { ConsultationForm } from '../../../../../components/consultation-form';
import { PatientError } from '../../../../../components/patient-error';

export default async function ConsultationPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  let data:ConsultationDetails;
  try {data=await apiGet<ConsultationDetails>('/api/appointments/'+encodeURIComponent(id)+'/consultation');}
  catch(error){if(error instanceof ApiError&&[400,404].includes(error.status))notFound();if(error instanceof ApiError)return <PatientError message={error.message} href={`/appointments/${encodeURIComponent(id)}/consultation`}/>;throw error;}
  const {appointment:a,consultation:c}=data;
  const admin=(await getAuth()).user?.role==='ADMIN';
  return <>
    <Link href="/appointments" className="text-sm font-medium text-teal-700">← Appointments</Link>
    <h1 className="mt-6 text-3xl font-semibold">Consultation</h1>
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5"><Link href={'/patients/'+a.patientId} className="wrap-anywhere text-lg font-semibold text-teal-800">{a.patientName} · {a.uhid}</Link><p className="mt-3 wrap-anywhere text-sm">{a.doctorName} · {a.department}</p><p className="mt-2 text-sm text-slate-600">{a.date} at {a.time} · {statusLabel(a.status)}</p></section>
    {admin&&a.status==='CHECKED_IN'?<ConsultationForm appointmentId={a.id} consultation={c}/>:<>
      <p className="mt-5 text-sm text-slate-600">{a.status==='COMPLETED'?'This appointment is complete. Clinical details are read-only.':a.status==='CANCELLED'?'This appointment was cancelled.':!admin?'Only Admin can record clinical details.':'Check in the patient from Appointments before recording the consultation.'}</p>
      {c?<section className="mt-6 space-y-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Clinical record</h2><dl className="space-y-5">{([['symptoms','Symptoms / presenting complaints'],['diagnosis','Diagnosis'],['notes','Consultation notes'],['advice','Advice']] as const).map(([key,label])=><div key={key}><dt className="text-sm font-semibold">{label}</dt><dd className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-slate-700">{c[key]||'Not recorded.'}</dd></div>)}</dl><section><h3 className="font-semibold">Prescription</h3>{c.prescriptions.length?<div className="mt-3 grid gap-3 sm:grid-cols-2">{c.prescriptions.map((p,index)=><article key={index} className="rounded-lg border border-slate-200 p-4"><h4 className="wrap-anywhere font-semibold">{p.medicine}</h4><dl className="mt-3 space-y-2 text-sm">{([['dosage','Dosage'],['frequency','Frequency'],['duration','Duration'],['instructions','Instructions']] as const).map(([key,label])=><div key={key}><dt className="font-medium">{label}</dt><dd className="whitespace-pre-wrap wrap-anywhere text-slate-600">{p[key]||'None.'}</dd></div>)}</dl></article>)}</div>:<p className="mt-2 text-sm text-slate-500">No medicines prescribed.</p>}</section></section>:<p className="mt-6 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">No consultation recorded.</p>}
    </>}
  </>;
}
