"use client";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Patient } from "../lib/patients";

const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-800 disabled:opacity-60";
function Field({ name, label, error, children }: { name: string; label: string; error?: string; children: ReactNode }) {
  return <div><label htmlFor={name} className="mb-2 block text-sm font-medium text-slate-700">{label} <span aria-hidden="true" className="text-slate-400">*</span></label>{children}{error && <p id={name + "-error"} className="mt-2 text-xs text-red-700">{error}</p>}</div>;
}
export function PatientForm({ patient }: { patient?: Patient }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  function errorProps(name: string) {
    return { "aria-invalid": fields[name] ? true as const : undefined, "aria-describedby": fields[name] ? name + "-error" : undefined };
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = Object.fromEntries(["fullName", "dateOfBirth", "gender", "phone", "address", "emergencyContactName", "emergencyContactPhone"].map(key => [key, String(data.get(key) ?? "").trim()]));
    setBusy(true); setError(""); setFields({});
    try {
      const response = await fetch(patient ? `/api/patients/${patient.id}` : "/api/patients", {
        method: patient ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(15000),
      });
      if (response.status === 401) { window.location.assign("/login"); return; }
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error?.message ?? "Unable to save this patient. Please try again.");
        setFields(result?.error?.fields ?? {});
        return;
      }
      if (!result?.patient?.id) { setError("Unable to confirm the saved record. Please check the patient directory."); return; }
      window.location.assign(`/patients/${result.patient.id}?${patient ? "updated" : "created"}=1`);
    } catch { setError("The request could not be completed. Check the patient directory before trying again."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-7 rounded-2xl border border-slate-200 bg-white">
    <div className="border-b border-slate-100 px-6 py-5"><h2 className="text-base font-semibold">Patient details</h2><p className="mt-1 text-xs text-slate-500">All fields are required.{!patient && " A unique UHID is assigned when the record is saved."}</p></div>
    <fieldset disabled={busy} className="grid gap-6 px-6 py-7 sm:grid-cols-2">
      <div className="sm:col-span-2"><Field name="fullName" label="Full name" error={fields.fullName}>
        <input id="fullName" name="fullName" autoComplete="off" required minLength={2} maxLength={150} defaultValue={patient?.fullName} className={inputClass} {...errorProps("fullName")} />
      </Field></div>
      <Field name="dateOfBirth" label="Date of birth" error={fields.dateOfBirth}>
        <input id="dateOfBirth" name="dateOfBirth" type="date" required min="0001-01-01" max={new Date().toISOString().slice(0, 10)} defaultValue={patient?.dateOfBirth} className={inputClass} {...errorProps("dateOfBirth")} />
      </Field>
      <Field name="gender" label="Gender" error={fields.gender}>
        <select id="gender" name="gender" required defaultValue={patient?.gender ?? ""} className={inputClass} {...errorProps("gender")}><option value="" disabled>Select gender</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select>
      </Field>
      <Field name="phone" label="Phone number" error={fields.phone}>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" required minLength={7} maxLength={40} defaultValue={patient?.phone} placeholder="Include country code if applicable" className={inputClass} {...errorProps("phone")} />
      </Field>
      <div className="sm:col-span-2"><Field name="address" label="Address" error={fields.address}>
        <textarea id="address" name="address" autoComplete="off" required minLength={5} maxLength={500} rows={3} defaultValue={patient?.address} className={inputClass} {...errorProps("address")} />
      </Field></div>
      <div className="border-t border-slate-100 pt-5 sm:col-span-2"><h2 className="text-base font-semibold">Emergency contact</h2></div>
      <Field name="emergencyContactName" label="Contact name" error={fields.emergencyContactName}>
        <input id="emergencyContactName" name="emergencyContactName" autoComplete="off" required minLength={2} maxLength={150} defaultValue={patient?.emergencyContactName} className={inputClass} {...errorProps("emergencyContactName")} />
      </Field>
      <Field name="emergencyContactPhone" label="Contact phone" error={fields.emergencyContactPhone}>
        <input id="emergencyContactPhone" name="emergencyContactPhone" type="tel" inputMode="tel" autoComplete="off" required minLength={7} maxLength={40} defaultValue={patient?.emergencyContactPhone} className={inputClass} {...errorProps("emergencyContactPhone")} />
      </Field>
    </fieldset>
    <div className="border-t border-slate-100 px-6 py-5">
      {error && <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-3"><Link href={patient ? `/patients/${patient.id}` : "/patients"} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-600">Cancel</Link>
        <button type="submit" disabled={busy} className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{busy ? "Saving…" : patient ? "Save changes" : "Register patient"}</button>
      </div>
    </div>
  </form>;
}
