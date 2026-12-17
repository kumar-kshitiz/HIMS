"use client";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const registering = mode === "register";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    if (registering && data.get("password") !== data.get("confirmPassword")) {
      setError("Passwords do not match."); return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(registering ? { name: String(data.get("name")).trim() } : {}),
          email: String(data.get("email")).trim(),
          password: data.get("password"),
        }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setError(result?.error?.message ?? "Unable to continue. Please try again."); return; }
      window.location.assign("/dashboard");
    } catch (requestError) {
      setError(requestError instanceof DOMException && requestError.name === "TimeoutError"
        ? "The request took too long. Please try signing in again."
        : "We could not reach the service. Please try again shortly.");
    } finally { setBusy(false); }
  }
  return <>
    <form onSubmit={submit} className="mt-8 space-y-5">
      {registering && <div><label htmlFor="name" className="mb-2 block text-sm font-medium text-slate-700">Full name</label>
        <input id="name" name="name" type="text" autoComplete="name" required minLength={2} maxLength={100} disabled={busy} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm disabled:opacity-60" /></div>}
      <div><label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">Email address</label>
        <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} placeholder="you@hospital.example" disabled={busy} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm placeholder:text-slate-400 disabled:opacity-60" /></div>
      <div><label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">Password</label>
        <div className="relative"><input id="password" name="password" type={show ? "text" : "password"} autoComplete={registering ? "new-password" : "current-password"} required minLength={registering ? 8 : 1} maxLength={128} aria-describedby={registering ? "password-help" : undefined} disabled={busy} className="w-full rounded-lg border border-slate-300 bg-white py-3 pr-18 pl-4 text-sm disabled:opacity-60" />
        <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 px-4 text-xs font-medium text-slate-600">{show ? "Hide" : "Show"}</button></div>
        {registering && <p id="password-help" className="mt-2 text-xs text-slate-500">Use at least 8 characters.</p>}
      </div>
      {registering && <div><label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium text-slate-700">Confirm password</label>
        <input id="confirmPassword" name="confirmPassword" type={show ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={128} disabled={busy} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm disabled:opacity-60" /></div>}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">{error}</p>}
      <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-3 rounded-lg bg-teal-700 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60">
        {busy ? (registering ? "Creating account…" : "Signing in…") : (registering ? "Create account" : "Sign in to workspace")}
        {!busy && <span aria-hidden="true">→</span>}
      </button>
    </form>
    <p className="mt-6 text-center text-sm text-slate-500">{registering ? "Already have an account? " : "New to the workspace? "}
      <Link href={registering ? "/login" : "/register"} className="font-semibold text-teal-700 hover:underline">{registering ? "Sign in" : "Create an account"}</Link>
    </p>
  </>;
}
