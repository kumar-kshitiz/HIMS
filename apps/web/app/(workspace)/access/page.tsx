import Link from "next/link";
import { requireAuth, getRoles } from "../../../lib/auth";
import { Unavailable } from "../../../components/unavailable";
export default async function Access() {
  const { user, unavailable } = await requireAuth();
  if (unavailable || !user) return <Unavailable />;
  if (user.role !== "ADMIN") return <><h1 className="text-2xl font-semibold">Access restricted</h1><p className="mt-3 text-sm text-slate-600">This page requires an Admin account.</p><Link href="/dashboard" className="mt-6 inline-block text-sm font-semibold text-teal-700">Return to overview</Link></>;
  const data = await getRoles();
  if (!data) return <Unavailable />;
  return <><p className="text-xs font-semibold tracking-[.16em] text-teal-700 uppercase">Admin</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Role access</h1><p className="mt-3 text-sm text-slate-500">The two staff roles in this workspace.</p><div className="mt-8 grid gap-5 md:grid-cols-2">{data.roles.map((item: { role: string; description: string }) => <section key={item.role} className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="text-base font-semibold">{item.role === "ADMIN" ? "Admin" : "Reception"}</h2><p className="mt-3 text-sm leading-6 text-slate-500">{item.description}</p></section>)}</div></>;
}
