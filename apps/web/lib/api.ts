import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export async function apiGet<T>(path: string): Promise<T> {
  const token = (await cookies()).get("hims_session")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) redirect("/login");
  let response: Response;
  try {
    response = await fetch(`${process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000"}${path}`, {
      headers: { Cookie: `hims_session=${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000),
    });
  } catch { throw new ApiError(503, "Patient records are temporarily unavailable. Please try again."); }
  if (response.status === 401) redirect("/login");
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.error?.message ?? "Unable to load patient records.");
  }
  return response.json();
}
