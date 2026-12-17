export function Brand({ light = false }: { light?: boolean }) {
  return <div className="flex items-center gap-3">
    <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-xl ${light ? "bg-white/15 text-white" : "bg-teal-700 text-white"}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z" fill="currentColor"/></svg>
    </span>
    <div><p className={`text-xl font-bold tracking-wider ${light ? "text-white" : "text-slate-900"}`}>HIMS</p><p className={`text-[10px] tracking-[.14em] uppercase ${light ? "text-teal-100" : "text-slate-500"}`}>Hospital workspace</p></div>
  </div>;
}
