"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/monitor", label: "Monitor" },
  { href: "/activity", label: "Activity" },
  { href: "/worksite", label: "Worksite" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <>
      <header className="hidden border-b border-border bg-surface sm:block print:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3 sm:px-6">
          <span className="text-sm font-semibold tracking-wide text-brand">
            MERCURY <span className="font-normal text-muted">· OSHA Heat Compliance</span>
          </span>
          <nav className="flex gap-1">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  pathname === link.href ? "bg-brand text-brand-foreground" : "text-muted hover:bg-background"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-surface sm:hidden print:hidden">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-3 text-xs font-medium ${
              pathname === link.href ? "text-brand" : "text-muted"
            }`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
