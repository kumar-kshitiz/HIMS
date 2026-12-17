export type Ward={id:string;name:string};
export type Room={id:string;name:string;wardId:string;wardName:string};
export type Bed={id:string;name:string;status:string;roomId:string;roomName:string;wardId:string;wardName:string};
export type Admission={id:string;patientId:string;patientName:string;uhid:string;doctorId:string;doctorName:string;bedId:string;bedName:string;roomName:string;wardName:string;reason:string;admittedAt:string;status:string};
export type AdmissionList={admissions:Admission[];total:number;page:number;totalPages:number};
