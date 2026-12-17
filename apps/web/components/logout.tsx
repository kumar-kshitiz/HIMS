"use client";
import { useState } from "react";
export function Logout() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", signal: AbortSignal.timeout(10000) });
      if (!response.ok) { setError("Could not sign out. Try again."); return; }
      window.location.assign("/login");
    } catch { setError("Could not sign out. Check your connection."); }
    finally { setBusy(false); }
  }
  return <div><button onClick={logout} disabled={busy} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60">{busy ? "Signing out…" : "Sign out"}</button>{error && <p role="alert" className="mt-2 max-w-52 text-xs text-red-700">{error}</p>}</div>;
}
