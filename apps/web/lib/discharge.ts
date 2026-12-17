export type DischargeSummary={diagnosis:string;summary:string;advice:string;followUp:string;version:number;updatedAt:string;dischargedAt:string|null;finalBillId:string|null};
export type DischargeDetails={status:string;summary:DischargeSummary|null;bill:{id:string;number:string;totalMinor:string;paidMinor:string;balanceMinor:string;status:string}|null};
