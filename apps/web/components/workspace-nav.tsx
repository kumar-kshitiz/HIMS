"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function WorkspaceNav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const links = [
    { href: "/dashboard", label: "Overview" },
    { href: "/patients", label: "Patients" },
    { href: "/doctors", label: "Doctors" },
    { href: "/appointments", label: "Appointments" },
    { href: "/admissions", label: "Admissions" },
    { href: "/beds", label: "Beds" },
    { href: "/billing", label: "Billing" },
    { href: "/reports", label: "Reports" },
    ...(admin ? [{ href: "/access", label: "Role access" }] : []),
  ];
  return <nav aria-label="Main navigation" className="mt-6 flex flex-wrap gap-2 lg:mt-0 lg:flex-col">
    {links.map(item => {
      const active = pathname === item.href || pathname.startsWith(item.href + "/");
      return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`rounded-lg px-4 py-3 text-sm font-medium ${active ? "bg-teal-50 font-semibold text-teal-800" : "text-slate-600 hover:bg-slate-50"}`}>{item.label}</Link>;
    })}
  </nav>;
}
