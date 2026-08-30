"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorksite } from "@/hooks/useWorksite";

export default function Home() {
  const router = useRouter();
  const { worksite, hydrated } = useWorksite();

  useEffect(() => {
    if (!hydrated) return;
    router.replace(worksite ? "/monitor" : "/worksite");
  }, [hydrated, worksite, router]);

  return (
    <main className="flex flex-1 items-center justify-center">
      <p className="text-sm text-muted">Loading…</p>
    </main>
  );
}
