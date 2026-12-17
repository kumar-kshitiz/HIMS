"use client";
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { Consultation, Prescription } from '../lib/consultations';

const inputClass = 'mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm';
const emptyPrescription = ():Prescription => ({medicine:'',dosage:'',frequency:'',duration:'',instructions:''});
const prescriptionFields = [
  {key:'medicine',label:'Medicine',max:150}, {key:'dosage',label:'Dosage',max:100},
  {key:'frequency',label:'Frequency',max:100}, {key:'duration',label:'Duration',max:100},
  {key:'instructions',label:'Instructions (optional)',max:300},
] as const;
export function ConsultationForm({appointmentId,consultation}:{appointmentId:string;consultation:Consultation|null}) {
  const router=useRouter();
  const [prescriptions,setPrescriptions]=useState<Prescription[]>(consultation?.prescriptions??[]);
  const [version,setVersion]=useState(consultation?.version??0);
  const [busy,setBusy]=useState(false),[completed,setCompleted]=useState(false),[uncertain,setUncertain]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[fields,setFields]=useState<Record<string,string>>({});
  function errorProps(key:string) {return {'aria-invalid':!!fields[key],'aria-describedby':fields[key]?key+'-error':undefined};}
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter=(event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;
    const complete=submitter?.value==='complete';
    if(complete&&!window.confirm('Save this consultation and complete the appointment? The clinical record will become read-only.')) return;
    const form=new FormData(event.currentTarget);
    const payload={...Object.fromEntries(['symptoms','diagnosis','notes','advice'].map(key=>[key,String(form.get(key)??'').trim()])),prescriptions,version,complete};
    setBusy(true);setError('');setNotice('');setFields({});
    try {
      const response=await fetch('/api/appointments/'+appointmentId+'/consultation',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
      if(response.status===401){window.location.assign('/login');return;}
      const data=await response.json();
      if(!response.ok){setError(data?.error?.message??'Unable to save the consultation.');setFields(data?.error?.fields??{});if(response.status===409)setUncertain(true);return;}
      setVersion(data.consultation.version);setCompleted(complete);setNotice(complete?'Consultation saved and appointment completed.':'Consultation saved.');router.refresh();
    } catch {setError('Unable to confirm the save. Reload the record before trying again.');setUncertain(true);}
    finally {setBusy(false);}
  }
  return <form onSubmit={save} className="mt-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Clinical details</h2><p className="mt-2 text-sm text-slate-500">Symptoms and diagnosis are required. Add medicines only when prescribed.</p>
    <fieldset disabled={busy||completed||uncertain} className="mt-6 space-y-6">
      {([{key:'symptoms',label:'Symptoms / presenting complaints',max:3000,required:true},{key:'diagnosis',label:'Diagnosis',max:3000,required:true},{key:'notes',label:'Consultation notes (optional)',max:5000,required:false},{key:'advice',label:'Advice (optional)',max:3000,required:false}] as const).map(field=><div key={field.key}>
        <label htmlFor={field.key} className="text-sm font-medium">{field.label}</label><textarea id={field.key} name={field.key} required={field.required} maxLength={field.max} rows={4} defaultValue={consultation?.[field.key]??''} className={inputClass} {...errorProps(field.key)}/>
        {fields[field.key]&&<p id={field.key+'-error'} className="mt-1 text-sm text-red-700">{fields[field.key]}</p>}
      </div>)}
      <section><h3 className="font-semibold">Prescription</h3>{!prescriptions.length&&<p className="mt-2 text-sm text-slate-500">No medicines added.</p>}
        {prescriptions.map((item,index)=><div key={index} className="mt-4 rounded-lg border border-slate-200 p-4"><div className="flex items-center justify-between gap-3"><h4 className="text-sm font-semibold">Medicine {index+1}</h4><button type="button" onClick={()=>setPrescriptions(rows=>rows.filter((_,i)=>i!==index))} className="text-sm font-medium text-red-700" aria-label={'Remove medicine '+(index+1)}>Remove</button></div><div className="mt-4 grid gap-4 sm:grid-cols-2">{prescriptionFields.map(field=>{const key=`prescriptions.${index}.${field.key}`;return <div key={field.key}><label htmlFor={key} className="text-sm font-medium">{field.label}</label><input id={key} required={field.key!=='instructions'} maxLength={field.max} value={item[field.key]} onChange={e=>setPrescriptions(rows=>rows.map((row,i)=>i===index?{...row,[field.key]:e.target.value}:row))} className={inputClass} {...errorProps(key)}/>{fields[key]&&<p id={key+'-error'} className="mt-1 text-sm text-red-700">{fields[key]}</p>}</div>;})}</div></div>)}
        <button type="button" disabled={prescriptions.length>=20} onClick={()=>setPrescriptions(rows=>[...rows,emptyPrescription()])} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50">Add medicine</button>
      </section>
      <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5"><button type="submit" value="save" className="rounded-lg border border-teal-700 px-5 py-3 text-sm font-semibold text-teal-800 disabled:opacity-50">{busy?'Saving…':'Save consultation'}</button><button type="submit" value="complete" className="rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Save and complete appointment</button></div>
    </fieldset>
    {error&&<p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{uncertain&&<button type="button" onClick={()=>window.location.reload()} className="mt-3 text-sm font-semibold text-teal-700 underline">Reload saved record (discards unsaved changes)</button>}{notice&&<p role="status" className="mt-4 text-sm text-teal-800">{notice}</p>}
  </form>;
}
