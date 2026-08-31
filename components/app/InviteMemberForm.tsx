"use client";

import { useState } from "react";

export default function InviteMemberForm() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("supervisor");
  const [sent, setSent] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSent(email.trim());
    setEmail("");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@company.com"
          className="w-64 rounded-md border border-border bg-background px-3 py-2 font-normal text-foreground"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
        Role
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-2 font-normal text-foreground"
        >
          <option value="supervisor">Supervisor</option>
          <option value="viewer">Viewer</option>
          <option value="owner">Owner</option>
        </select>
      </label>
      <button
        type="submit"
        className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground"
      >
        Send invite
      </button>
      {sent && (
        <p className="w-full text-sm text-status-normal">Invitation queued for {sent}. (Demo — no email is sent.)</p>
      )}
    </form>
  );
}
