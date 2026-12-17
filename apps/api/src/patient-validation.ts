import { z } from "zod";

export function validBirthDate(value: string, today = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "0001-01-01" || value > today) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function normalizePhone(value: string) {
  return (value.startsWith("+") ? "+" : "") + value.replace(/\D/g, "");
}
const phone = z.string().trim().max(40, "Phone number is too long.")
  .refine(value => /^\+?[0-9() .-]+$/.test(value) && /^\+?\d{7,15}$/.test(normalizePhone(value)), "Enter a phone number with 7–15 digits.")
  .transform(normalizePhone);

export const patientInput = z.object({
  fullName: z.string().trim().min(2, "Enter the patient's full name.").max(150, "Use at most 150 characters."),
  dateOfBirth: z.string().refine(value => validBirthDate(value), "Enter a real birth date that is not in the future."),
  gender: z.enum(["MALE", "FEMALE", "OTHER"], { error: "Select a gender." }),
  phone,
  address: z.string().trim().min(5, "Enter the patient's address.").max(500, "Use at most 500 characters."),
  emergencyContactName: z.string().trim().min(2, "Enter the emergency contact's name.").max(150, "Use at most 150 characters."),
  emergencyContactPhone: phone,
}).strict();
export const patientUpdate = patientInput.partial().refine(value => Object.keys(value).length > 0, "Provide at least one patient field to update.");
export const patientId = z.uuid();
export const patientQuery = z.object({
  search: z.string().trim().max(100, "Search must be at most 100 characters.").default(""),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
}).strict();
export function escapeSearch(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
