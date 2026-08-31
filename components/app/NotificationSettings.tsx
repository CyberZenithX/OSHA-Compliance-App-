"use client";

import { useState } from "react";
import { apiSend } from "@/lib/api-client";
import type { NotificationChannelRow } from "@/lib/db/types";

const KIND_LABEL: Record<string, string> = { email: "Email", sms: "SMS", webhook: "Webhook" };

export default function NotificationSettings({
  initialChannels,
}: {
  initialChannels: NotificationChannelRow[];
}) {
  const [channels, setChannels] = useState(initialChannels);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggle(id: string, enabled: boolean) {
    setBusyId(id);
    try {
      const { channels } = await apiSend<{ channels: NotificationChannelRow[] }>(
        "/api/org/notifications",
        "PATCH",
        { id, enabled },
      );
      setChannels(channels);
    } finally {
      setBusyId(null);
    }
  }

  if (channels.length === 0) {
    return <p className="text-sm text-muted">No alert channels configured.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {channels.map((c) => (
        <li
          key={c.id}
          className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2"
        >
          <span className="text-sm text-foreground">
            <span className="font-medium">{KIND_LABEL[c.kind] ?? c.kind}</span> · {c.target}
          </span>
          <button
            type="button"
            onClick={() => toggle(c.id, !c.enabled)}
            disabled={busyId === c.id}
            className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${
              c.enabled
                ? "bg-status-normal-bg text-status-normal"
                : "bg-status-unavailable-bg text-status-unavailable"
            }`}
          >
            {c.enabled ? "Enabled" : "Disabled"}
          </button>
        </li>
      ))}
    </ul>
  );
}
