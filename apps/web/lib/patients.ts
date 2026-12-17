export type Gender = "MALE" | "FEMALE" | "OTHER";
export type PatientInput = {
  fullName: string; dateOfBirth: string; gender: Gender; phone: string; address: string;
  emergencyContactName: string; emergencyContactPhone: string;
};
export type Patient = PatientInput & { id: string; uhid: string; createdAt: string; updatedAt: string };
export type PatientList = { patients: Patient[]; total: number; page: number; pageSize: number; totalPages: number };

export function dateLabel(value: string) {
  const date = new Date(value.length === 10 ? value + "T00:00:00Z" : value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}
export function ageLabel(value: string) {
  const birth = new Date(value + "T00:00:00Z");
  const today = new Date();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  if (today.getUTCMonth() < birth.getUTCMonth() || (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate())) age--;
  return age + (age === 1 ? " year" : " years");
}
export function genderLabel(value: Gender) {
  return { MALE: "Male", FEMALE: "Female", OTHER: "Other" }[value];
}
