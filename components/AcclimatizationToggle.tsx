"use client";

type AcclimatizationToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/**
 * §3395(h)/§3396(h) require closer supervision of new or returning employees
 * during their acclimatization period, regardless of which temperature tier
 * is active. That's a day-to-day operational fact (who's on-site today), not
 * a worksite property, so it lives here as a session toggle rather than on
 * the persisted Worksite record.
 */
export default function AcclimatizationToggle({ checked, onChange }: AcclimatizationToggleProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border"
      />
      <span>
        <span className="block text-sm font-semibold text-foreground">
          New or returning employees on-site today
        </span>
        <span className="mt-0.5 block text-sm text-muted">
          Adds a reminder to closely observe employees during their acclimatization period (8 CCR §3395(h) / §3396(h)).
        </span>
      </span>
    </label>
  );
}
