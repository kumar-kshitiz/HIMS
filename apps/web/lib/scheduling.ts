export type Doctor = { id:string; name:string; department:string; speciality:string };
export type Slot = { id:string; date:string; time:string; available:boolean };
export type Appointment = { hasConsultation?:boolean; id:string; patientId:string; patientName:string; uhid:string; doctorId:string; doctorName:string; department:string; date:string; time:string; status:string };
export type AppointmentList = { appointments:Appointment[]; total:number; page:number; totalPages:number };
export const statuses = ['BOOKED','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED'];
export const statusLabel = (value:string) => value.toLowerCase().replaceAll('_',' ').replace(/^./,v=>v.toUpperCase());
