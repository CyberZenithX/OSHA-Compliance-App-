"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type TopbarProps = {
  orgName: string;
  user: { name: string; email: string; role: string };
};

export default function Topbar({ orgName, user }: TopbarProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 sm:px-6 lg:px-8 print:hidden">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold tracking-wide text-brand lg:hidden">MERCURY</span>
        <span className="hidden text-sm text-muted lg:inline">{orgName}</span>
      </div>

      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-foreground hover:bg-background"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
            {initials || "?"}
          </span>
          <span className="hidden sm:inline">{user.name}</span>
        </button>

        {open && (
          <div className="absolute right-0 z-30 mt-1 w-56 rounded-md border border-border bg-surface p-1 shadow-lg">
            <div className="px-3 py-2">
              <p className="text-sm font-medium text-foreground">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
              <p className="mt-0.5 text-xs uppercase tracking-wide text-muted">{user.role}</p>
            </div>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="w-full rounded px-3 py-2 text-left text-sm text-foreground hover:bg-background disabled:opacity-50"
            >
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
