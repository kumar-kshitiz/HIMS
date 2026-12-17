import Link from "next/link";
import { requireAuth } from "../../lib/auth";
import { Brand } from "../../components/brand";
import { Logout } from "../../components/logout";
import { Unavailable } from "../../components/unavailable";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { user, unavailable } = await requireAuth();
  if (unavailable || !user) return <Unavailable />;
  const initials = user.name.split(" ").map(x => x[0]).slice(0, 2).join("");
  return <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
    <aside className="flex flex-col border-r border-slate-200 bg-white px-6 py-7 lg:min-h-screen">
      <Brand />
      <p className="mt-9 mb-3 hidden text-[10px] font-semibold tracking-[.15em] text-slate-400 uppercase lg:block">Workspace</p>
      <nav aria-label="Main navigation" className="mt-6 flex gap-2 lg:mt-0 lg:flex-col">
        <Link href="/dashboard" className="rounded-lg bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800">Overview</Link>
        {user.role === "ADMIN" && <Link href="/access" className="rounded-lg px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50">Role access</Link>}
      </nav>
      <div className="mt-auto hidden border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500 lg:block">HIMS evaluation workspace<br/><span className="text-slate-400">Fictional demo data only</span></div>
    </aside>
    <div className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 sm:px-10">
        <p className="text-sm text-slate-500">Hospital workspace <span aria-hidden="true" className="mx-2 text-slate-300">/</span><span className="text-slate-800">Staff portal</span></p>
        <div className="flex items-center gap-4"><div className="flex items-center gap-3"><span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-800">{initials}</span><div><p className="text-xs font-semibold text-slate-800">{user.name}</p><p className="mt-0.5 text-[11px] text-slate-500">{user.role === "ADMIN" ? "Admin" : "Reception"}</p></div></div><Logout /></div>
      </header>
      <main id="main-content" className="mx-auto max-w-6xl px-6 py-8 sm:px-10 sm:py-10">{children}</main>
    </div>
  </div>;
}
