import Link from "next/link";
export function Unavailable() {
  return <main className="flex min-h-screen items-center justify-center px-6"><div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8"><h1 className="text-2xl font-semibold">Workspace temporarily unavailable</h1><p className="mt-3 text-sm leading-6 text-slate-600">We could not verify your session. Please try again shortly.</p><Link href="/dashboard" className="mt-6 inline-block rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white">Try again</Link></div></main>;
}
