import type { Appointment } from './scheduling';
export type Prescription = { medicine:string; dosage:string; frequency:string; duration:string; instructions:string };
export type Consultation = { symptoms:string; diagnosis:string; notes:string; advice:string; prescriptions:Prescription[]; version:number; createdAt:string; updatedAt:string; recordedBy:string };
export type ConsultationDetails = { appointment:Appointment; consultation:Consultation|null };
