import Link from "next/link";
export default function PatientNotFound() {
  return <section className="rounded-xl border border-slate-200 bg-white p-8"><h1 className="text-2xl font-semibold">Patient not found</h1><p className="mt-3 text-sm text-slate-500">This patient record could not be found. Check the UHID in the directory.</p><Link href="/patients" className="mt-6 inline-block text-sm font-semibold text-teal-700 hover:underline">Return to patient directory</Link></section>;
}
