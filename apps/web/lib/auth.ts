import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export type User = { id: string; name: string; email: string; role: "ADMIN" | "RECEPTION" };
export type AuthState = { user: User | null; unavailable: boolean };

export async function getAuth(): Promise<AuthState> {
  const cookie = (await cookies()).get("hims_session")?.value;
  if (!cookie || !/^[a-f0-9]{64}$/.test(cookie)) return { user: null, unavailable: false };
  try {
    const response = await fetch(`${process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000"}/api/auth/me`, {
      headers: { Cookie: `hims_session=${cookie}` }, cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    if (response.status === 401) return { user: null, unavailable: false };
    if (!response.ok) return { user: null, unavailable: true };
    const data = await response.json();
    return { user: data.user, unavailable: false };
  } catch { return { user: null, unavailable: true }; }
}
export async function requireAuth() {
  const state = await getAuth();
  if (!state.user && !state.unavailable) redirect("/login");
  return state;
}
export async function getRoles() {
  const cookie = (await cookies()).get("hims_session")?.value;
  if (!cookie) return null;
  try {
    const response = await fetch(`${process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000"}/api/auth/roles`, {
      headers: { Cookie: `hims_session=${cookie}` }, cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    return response.ok ? await response.json() : null;
  } catch { return null; }
}
