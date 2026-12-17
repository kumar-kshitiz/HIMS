import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, apiGet } from "../../../../lib/api";
import type { AppointmentList } from "../../../../lib/scheduling";
import { AppointmentCard } from "../../../../components/scheduling";
import type { AdmissionList } from "../../../../lib/admissions";
import { moneyLabel } from "../../../../lib/billing";
import type { BillList } from "../../../../lib/billing";
import type { Patient } from "../../../../lib/patients";
import { ageLabel, dateLabel, genderLabel } from "../../../../lib/patients";
import { PatientError } from "../../../../components/patient-error";

export default async function PatientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; updated?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  let patient: Patient;
  try { patient = (await apiGet<{ patient: Patient }>("/api/patients/" + encodeURIComponent(id))).patient; }
  catch (error) {
    if (error instanceof ApiError && [400, 404].includes(error.status)) notFound();
    if (error instanceof ApiError) return <PatientError message={error.message} href={`/patients/${encodeURIComponent(id)}`} />;
    throw error;
  }
  let history: AppointmentList | null = null;
  try { history = await apiGet<AppointmentList>("/api/appointments?patientId=" + encodeURIComponent(id)); } catch (error) { if (!(error instanceof ApiError)) throw error; }
  let admissions: AdmissionList | null = null;
  try { admissions = await apiGet<AdmissionList>("/api/admissions?patientId=" + encodeURIComponent(id)); } catch (error) { if (!(error instanceof ApiError)) throw error; }
  let bills: BillList | null = null;
  try { bills = await apiGet<BillList>("/api/bills?patientId=" + encodeURIComponent(id)); } catch (error) { if (!(error instanceof ApiError)) throw error; }
  return <>
    <Link href="/patients" className="text-sm font-medium text-teal-700 hover:underline">← Patient directory</Link>
    <div className="mt-6 flex flex-wrap items-start justify-between gap-5"><div className="min-w-0 max-w-full flex-1"><p className="text-xs font-semibold tracking-[.15em] text-teal-700 uppercase">{patient.uhid}</p><h1 className="mt-3 wrap-anywhere text-3xl font-semibold tracking-tight">{patient.fullName}</h1><p className="mt-3 text-sm text-slate-500">{ageLabel(patient.dateOfBirth)} · {genderLabel(patient.gender)} · Registered {dateLabel(patient.createdAt)}</p></div><Link href={`/patients/${patient.id}/edit`} className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Edit patient</Link></div>
    {(query.created === "1" || query.updated === "1") && <p role="status" className="mt-6 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">{query.created === "1" ? `Patient registered successfully. UHID: ${patient.uhid}.` : "Patient details updated successfully."}</p>}
    <div className="mt-8 grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="border-b border-slate-100 pb-4 text-base font-semibold">Patient information</h2><dl className="mt-5 space-y-5"><div><dt className="text-xs text-slate-500">Date of birth</dt><dd className="mt-1.5 text-sm font-medium">{dateLabel(patient.dateOfBirth)}</dd></div><div><dt className="text-xs text-slate-500">Phone number</dt><dd className="mt-1.5 text-sm font-medium"><a href={`tel:${patient.phone}`} className="text-teal-700 hover:underline">{patient.phone}</a></dd></div><div><dt className="text-xs text-slate-500">Address</dt><dd className="mt-1.5 whitespace-pre-line wrap-anywhere text-sm leading-6">{patient.address}</dd></div></dl></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="border-b border-slate-100 pb-4 text-base font-semibold">Emergency contact</h2><dl className="mt-5 space-y-5"><div><dt className="text-xs text-slate-500">Contact name</dt><dd className="mt-1.5 wrap-anywhere text-sm font-medium">{patient.emergencyContactName}</dd></div><div><dt className="text-xs text-slate-500">Phone number</dt><dd className="mt-1.5 text-sm font-medium"><a href={`tel:${patient.emergencyContactPhone}`} className="text-teal-700 hover:underline">{patient.emergencyContactPhone}</a></dd></div><div><dt className="text-xs text-slate-500">Record last updated</dt><dd className="mt-1.5 text-sm">{dateLabel(patient.updatedAt)}</dd></div></dl></section>
    </div>
    <section aria-labelledby="history-heading" className="mt-9"><h2 id="history-heading" className="text-lg font-semibold">Patient history</h2><p className="mt-2 text-sm text-slate-500">Appointments, admissions, bills and discharge records for this patient.</p><div className="mt-5 space-y-4"><h3 className="font-semibold">Appointments</h3>{history ? <>{history.appointments.length ? history.appointments.map(a => <AppointmentCard key={a.id} appointment={a}/>) : <p className="text-sm text-slate-500">No appointments recorded.</p>}<Link href={`/appointments?patientId=${patient.id}`} className="inline-block text-sm font-semibold text-teal-700">View appointments / book visit</Link></> : <p role="alert" className="text-sm text-red-700">Appointment history is temporarily unavailable. Refresh to retry.</p>}</div><div className="mt-6 space-y-4"><h3 className="font-semibold">Admissions</h3>{admissions ? <>{admissions.admissions.length ? admissions.admissions.map(a => <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-5"><Link href={'/admissions/'+a.id} className="wrap-anywhere text-sm font-semibold text-teal-800">{a.wardName} / {a.roomName} / {a.bedName}</Link><p className="mt-2 text-sm text-slate-600">{a.status.toLowerCase()} · {dateLabel(a.admittedAt)} · {a.doctorName}</p></article>) : <p className="text-sm text-slate-500">No admissions recorded.</p>}<Link href={`/admissions?patientId=${patient.id}&status=`} className="inline-block text-sm font-semibold text-teal-700">View all admissions</Link></> : <p role="alert" className="text-sm text-red-700">Admission history is temporarily unavailable. Refresh to retry.</p>}</div><div className="mt-6 space-y-4"><h3 className="font-semibold">Billing</h3>{bills ? <>{bills.bills.length ? bills.bills.map(b => <article key={b.id} className="rounded-xl border border-slate-200 bg-white p-5"><Link href={'/billing/'+b.id} className="text-sm font-semibold text-teal-800">{b.number}</Link><p className="mt-2 text-sm text-slate-600">{b.status.toLowerCase()} · Total {moneyLabel(b.totalMinor)} · Balance {moneyLabel(b.balanceMinor)}</p></article>) : <p className="text-sm text-slate-500">No bills recorded.</p>}<div className="flex flex-wrap gap-4"><Link href={`/billing?patientId=${patient.id}`} className="text-sm font-semibold text-teal-700">View all bills</Link><Link href={`/billing/new?patientId=${patient.id}`} className="text-sm font-semibold text-teal-700">Create outpatient bill</Link></div></> : <p role="alert" className="text-sm text-red-700">Billing history is temporarily unavailable. Refresh to retry.</p>}</div><div className="mt-5 grid gap-4 sm:grid-cols-2">{[

      ["Discharges", "No discharges recorded."],
    ].map(([title, message]) => <section key={title} className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-semibold">{title}</h3><p className="mt-3 text-sm text-slate-500">{message}</p></section>)}</div></section>
  </>;
}
