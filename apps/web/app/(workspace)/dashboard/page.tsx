import Link from 'next/link';
import {requireAuth} from '../../../lib/auth';
import {apiGet,ApiError} from '../../../lib/api';
import {moneyLabel} from '../../../lib/billing';
import {Unavailable} from '../../../components/unavailable';
import {PatientError} from '../../../components/patient-error';
type Overview={date:string;totalPatients:string;todayAppointments:string;occupiedBeds:string;availableBeds:string;activeAdmissions:string;pendingMinor:string;unpaidBills:string};
export default async function Dashboard(){
 const {user,unavailable}=await requireAuth();if(unavailable||!user)return <Unavailable/>;
 let data:Overview;try{data=await apiGet<Overview>('/api/dashboard');}catch(e){if(e instanceof ApiError)return <PatientError message={e.message} href="/dashboard"/>;throw e;}
 const cards=[{label:'Total patients',value:data.totalPatients,href:'/patients',note:'Registered patient records'},
 {label:"Today's appointments",value:data.todayAppointments,href:'/appointments?date='+data.date,note:'Excludes cancelled appointments'},
 {label:'Occupied beds',value:data.occupiedBeds,href:'/beds?status=OCCUPIED',note:'Beds allocated to inpatients'},
 {label:'Available beds',value:data.availableBeds,href:'/beds?status=AVAILABLE',note:'Ready for allocation'},
 {label:'Active admissions',value:data.activeAdmissions,href:'/admissions?status=ADMITTED',note:'Current inpatients'},
 {label:'Pending dues',value:moneyLabel(data.pendingMinor),href:'/reports',note:data.unpaidBills+' bills with a balance'}];
 return <><p className="text-xs font-semibold uppercase tracking-[.16em] text-teal-700">Overview</p><h1 className="mt-3 wrap-anywhere text-3xl font-semibold">Welcome, {user.name.split(' ')[0]}.</h1><p className="mt-3 text-sm text-slate-600">Hospital activity for {data.date} (UTC). Counts update when you open or refresh this page.</p><div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(c=><Link key={c.label} href={c.href} className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-teal-500"><h2 className="text-sm font-medium text-slate-600">{c.label}</h2><p className="mt-3 wrap-anywhere text-3xl font-semibold text-slate-900">{c.value}</p><p className="mt-3 text-xs text-slate-500">{c.note}</p></Link>)}</div><section className="mt-8 rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Continue a workflow</h2><div className="mt-5 flex flex-wrap gap-3">{[['/patients/new','Register patient'],['/appointments','Book / manage appointments'],['/admissions','Admit patient'],['/billing','Record payment'],['/reports','Review pending dues']].map(([href,label])=><Link key={href} href={href} className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-teal-800 hover:bg-teal-50">{label}</Link>)}</div></section><section className="mt-6 rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Your account</h2><p className="mt-3 wrap-anywhere text-sm text-slate-600">{user.name} · {user.email}</p><p className="mt-2 text-sm text-slate-600">{user.role==='ADMIN'?'Admin: operational, clinical and configuration access.':'Reception: registration, appointments, admissions, billing and prepared discharge.'}</p><p className="mt-4 text-xs text-slate-500">Use fictional records for this evaluation.</p></section></>;
}
