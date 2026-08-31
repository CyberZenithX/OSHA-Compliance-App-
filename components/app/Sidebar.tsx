"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { OrgPlan } from "@/lib/db/types";

const NAV = [
  { href: "/app", label: "Dashboard", exact: true },
  { href: "/app/worksites", label: "Worksites" },
  { href: "/app/activity", label: "Activity" },
  { href: "/app/reports", label: "Reports" },
  { href: "/app/team", label: "Team" },
  { href: "/app/settings", label: "Settings" },
  { href: "/app/billing", label: "Billing" },
];

function isActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar({ orgName, plan }: { orgName: string; plan: OrgPlan }) {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="border-b border-border px-5 py-4">
          <Link href="/app" className="block text-sm font-semibold tracking-wide text-brand">
            MERCURY
          </Link>
          <p className="mt-0.5 text-xs text-muted">OSHA Heat Compliance</p>
        </div>
        <div className="px-3 py-3">
          <p className="truncate px-2 text-sm font-semibold text-foreground">{orgName}</p>
          <p className="px-2 text-xs uppercase tracking-wide text-muted">{plan} plan</p>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3 pb-4">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive(pathname, item.href, item.exact)
                  ? "bg-brand text-brand-foreground"
                  : "text-muted hover:bg-background hover:text-foreground"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-surface lg:hidden print:hidden">
        {NAV.slice(0, 5).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-3 text-[11px] font-medium ${
              isActive(pathname, item.href, item.exact) ? "text-brand" : "text-muted"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
