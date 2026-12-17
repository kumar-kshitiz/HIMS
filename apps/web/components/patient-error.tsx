import Link from "next/link";
export function PatientError({ message, href = "/patients" }: { message: string; href?: string }) {
  return <section className="rounded-xl border border-slate-200 bg-white p-8"><h1 className="text-xl font-semibold">Unable to load patient records</h1><p role="alert" className="mt-3 text-sm leading-6 text-slate-600">{message}</p><Link href={href} className="mt-6 inline-block rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Try again</Link></section>;
}
