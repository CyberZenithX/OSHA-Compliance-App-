"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SignupForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", orgName: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not create your account.");
        setBusy(false);
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
      <h1 className="text-xl font-bold text-foreground">Create your workspace</h1>
      <p className="mt-1 text-sm text-muted">Start monitoring a California worksite with Mercury.</p>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
          Your name
          <input
            required
            value={form.name}
            onChange={set("name")}
            autoComplete="name"
            className="rounded-md border border-border bg-background px-3 py-2 font-normal text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
          Company / organization <span className="font-normal text-muted">(optional)</span>
          <input
            value={form.orgName}
            onChange={set("orgName")}
            autoComplete="organization"
            placeholder="Acme Grading"
            className="rounded-md border border-border bg-background px-3 py-2 font-normal text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
          Work email
          <input
            type="email"
            required
            value={form.email}
            onChange={set("email")}
            autoComplete="email"
            className="rounded-md border border-border bg-background px-3 py-2 font-normal text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
          Password <span className="font-normal text-muted">(8+ characters)</span>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={set("password")}
            autoComplete="new-password"
            className="rounded-md border border-border bg-background px-3 py-2 font-normal text-foreground"
          />
        </label>
        {error && <p className="text-sm text-status-critical">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-1 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-brand-foreground disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create workspace"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
