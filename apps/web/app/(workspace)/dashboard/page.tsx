import Link from "next/link";
import { requireAuth } from "../../../lib/auth";
import { Unavailable } from "../../../components/unavailable";
export default async function Dashboard() {
  const { user, unavailable } = await requireAuth();
  if (unavailable || !user) return <Unavailable />;
  return <>
    <p className="text-xs font-semibold tracking-[.16em] text-teal-700 uppercase">Overview</p>
    <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">Welcome, {user.name.split(" ")[0]}.</h1>
    <p className="mt-3 text-sm leading-6 text-slate-500">You are signed in to your hospital workspace.</p>
    <div className="mt-6 flex flex-wrap gap-3"><Link href="/patients" className="rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800">Patient directory</Link><Link href="/patients/new" className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700">Register patient</Link></div>
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-6 py-5"><h2 className="text-base font-semibold">Your account</h2><p className="mt-1 text-xs text-slate-500">Access is based on your assigned role.</p></div>
      <dl className="grid gap-7 px-6 py-7 sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Full name</dt><dd className="mt-2 text-sm font-medium">{user.name}</dd></div><div><dt className="text-xs text-slate-500">Email address</dt><dd className="mt-2 break-all text-sm font-medium">{user.email}</dd></div><div><dt className="text-xs text-slate-500">Assigned role</dt><dd className="mt-2"><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">{user.role === "ADMIN" ? "Admin" : "Reception"}</span></dd></div><div><dt className="text-xs text-slate-500">Account status</dt><dd className="mt-2 flex items-center gap-2 text-sm font-medium"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-600"/>Active</dd></div></dl>
    </section>
    <div className="mt-6 grid gap-5 md:grid-cols-2"><section className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="text-sm font-semibold">Your workspace access</h2><p className="mt-3 text-sm leading-6 text-slate-500">{user.role === "ADMIN" ? "Your Admin account includes restricted clinical and configuration actions." : "Your Reception account supports patient registration and hospital front-desk operations."}</p>{user.role === "ADMIN" && <Link href="/access" className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline">View role access <span aria-hidden="true">→</span></Link>}</section><section className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="text-sm font-semibold">Demo environment</h2><p className="mt-3 text-sm leading-6 text-slate-500">Use fictional records for this evaluation. Keep your account credentials private and sign out when you finish.</p></section></div>
  </>;
}
