import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, apiGet } from "../../../../../lib/api";
import type { Patient } from "../../../../../lib/patients";
import { PatientForm } from "../../../../../components/patient-form";
import { PatientError } from "../../../../../components/patient-error";

export default async function EditPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let patient: Patient;
  try { patient = (await apiGet<{ patient: Patient }>("/api/patients/" + encodeURIComponent(id))).patient; }
  catch (error) {
    if (error instanceof ApiError && [400, 404].includes(error.status)) notFound();
    if (error instanceof ApiError) return <PatientError message={error.message} href={`/patients/${encodeURIComponent(id)}/edit`} />;
    throw error;
  }
  return <div className="mx-auto max-w-3xl"><Link href={`/patients/${patient.id}`} className="text-sm font-medium text-teal-700 hover:underline">← Patient profile</Link><p className="mt-7 text-xs font-semibold tracking-[.16em] text-teal-700 uppercase">{patient.uhid}</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Edit patient</h1><p className="mt-3 text-sm text-slate-500">Update the patient's details. Their UHID stays the same.</p><PatientForm patient={patient} /></div>;
}
