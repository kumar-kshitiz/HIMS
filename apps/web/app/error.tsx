"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-lg px-6 py-20"><h1 className="text-2xl font-semibold">Unable to open this page</h1><p className="mt-3 text-sm text-slate-600">Please try again shortly.</p><button onClick={reset} className="mt-6 rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white">Try again</button></main>;
}
