import Link from "next/link";
import { requireAuth } from "../../../../lib/auth";
import { Unavailable } from "../../../../components/unavailable";
import { PatientForm } from "../../../../components/patient-form";
export default async function NewPatientPage() {
  const { user, unavailable } = await requireAuth();
  if (unavailable || !user) return <Unavailable />;
  return <div className="mx-auto max-w-3xl"><Link href="/patients" className="text-sm font-medium text-teal-700 hover:underline">← Patient directory</Link><p className="mt-7 text-xs font-semibold tracking-[.16em] text-teal-700 uppercase">Patient registration</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Register patient</h1><p className="mt-3 text-sm leading-6 text-slate-500">Create a patient record with their contact and emergency details.</p><PatientForm /></div>;
}
