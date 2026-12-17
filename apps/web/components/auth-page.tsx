import { redirect } from "next/navigation";
import { getAuth } from "../lib/auth";
import { Brand } from "./brand";
import { AuthForm } from "./auth-form";

export async function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { user } = await getAuth();
  if (user) redirect("/dashboard");
  const registering = mode === "register";
  return <main className="min-h-screen lg:grid lg:grid-cols-[.95fr_1.05fr]">
    <section className="relative overflow-hidden bg-[#103b42] px-6 py-6 text-white sm:px-14 lg:flex lg:min-h-screen lg:flex-col lg:px-16 lg:py-12">
      <Brand light />
      <div className="relative z-10 my-14 hidden max-w-lg lg:my-auto lg:block lg:py-20">
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-200/25 bg-white/5 px-3 py-1.5 text-xs text-teal-100"><span className="h-1.5 w-1.5 rounded-full bg-teal-300" /> Built around the patient journey</span>
        <h1 className="text-4xl leading-[1.16] font-semibold tracking-tight sm:text-5xl">Connected care.<br/><span className="text-teal-200">One workspace.</span></h1>
        <p className="mt-6 max-w-sm text-base leading-7 text-slate-200">A shared space for the people who keep hospital care moving.</p>
        <div aria-hidden="true" className="mt-10 flex items-center gap-3 text-teal-100">
          <svg width="100" height="30" viewBox="0 0 100 30" fill="none"><path d="M0 15h20l6-10 12 22L49 3l10 18 6-6h35" stroke="#7de2d2" strokeWidth="2"/></svg>
          <span className="text-xs tracking-wide">Every step, together</span>
        </div>
      </div>
      <p className="relative z-10 hidden text-xs text-teal-100/80 lg:block">Evaluation environment · Fictional demo data only</p>
      <div aria-hidden="true" className="pointer-events-none absolute -right-44 -bottom-28 h-[500px] w-[500px] rounded-full border-[65px] border-white/[.035]" />
    </section>
    <section className="flex min-w-0 items-center justify-center px-6 py-10 sm:px-12 sm:py-14 lg:py-16">
      <div className="w-full max-w-[400px]">
        <p className="mb-3 text-xs font-semibold tracking-[.18em] text-teal-700 uppercase">{registering ? "Join the workspace" : "Staff sign in"}</p>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-900">{registering ? "Create your account" : "Welcome back"}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-500">{registering ? "Choose your sign-in details to get started." : "Sign in with your email and password to continue."}</p>
        <AuthForm mode={mode} />
        <div className="mt-7 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <svg aria-hidden="true" className="mt-0.5 shrink-0 text-teal-700" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m12 3 8 3v6c0 5-8 9-8 9S4 17 4 12V6l8-3Z"/><path d="m8 12 3 3 5-6"/></svg>
          <p className="text-xs leading-5 text-slate-500">Your workspace permissions are based on your assigned role. Use fictional records in this evaluation environment.</p>
        </div>
      </div>
    </section>
  </main>;
}
