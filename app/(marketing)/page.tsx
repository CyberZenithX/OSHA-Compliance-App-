import Link from "next/link";

const FEATURES = [
  {
    title: "Live worksite conditions",
    body: "Street-level air temperature, humidity, heat index and wet-bulb for every pin — pulled from FortyGuard, refreshed automatically while a monitor is open.",
  },
  {
    title: "Deterministic Cal/OSHA rules",
    body: "A written rules engine encodes 8 CCR §3395 and §3396. It — not an AI — decides whether a legal threshold has been crossed, every time, the same way.",
  },
  {
    title: "Timestamped evidence",
    body: "Every reading, alert, acknowledgement and completed action is recorded with a time and the regulation it maps to. Export to CSV or print for an inspector.",
  },
  {
    title: "Outdoor & indoor",
    body: "Shade at 80°F, high-heat procedures at 95°F, the agriculture-only cool-down schedule, and the indoor §3396 82°F / 87°F tiers — including the ambiguous band.",
  },
  {
    title: "Alerts that reach you",
    body: "Critical status flashes the browser tab and fires a notification the moment a threshold is crossed — not just a number that quietly changes.",
  },
  {
    title: "Multiple worksites",
    body: "One dashboard across every site your crews are on today, each with its own live status, industry and indoor configuration.",
  },
];

const STEPS = [
  { n: "1", title: "Drop a pin", body: "Place each worksite on the map and set outdoor/indoor and construction/agriculture." },
  { n: "2", title: "Mercury watches conditions", body: "Conditions refresh automatically. The rules engine re-evaluates on every reading." },
  { n: "3", title: "Act on the checklist", body: "When a threshold is crossed you get the exact required actions, cited to the regulation." },
  { n: "4", title: "Keep the record", body: "Every step is timestamped. Export or print the log whenever you need to show it." },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">OSHA Heat Compliance App</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight text-foreground sm:text-5xl">
            Know exactly what Cal/OSHA requires the moment the heat crosses a line.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Mercury turns live worksite conditions into a deterministic §3395 / §3396 compliance decision, the required
            supervisor actions, and a timestamped record you can hand to an inspector.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="rounded-md bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground"
            >
              Start monitoring free
            </Link>
            <Link
              href="/pricing"
              className="rounded-md border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground hover:bg-background"
            >
              See pricing
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">No card required for the trial</p>

          <div className="mt-6 max-w-2xl rounded-lg border border-border bg-surface p-4">
            <p className="text-sm font-semibold text-foreground">California only for now</p>
            <p className="mt-1 text-sm text-muted">
              Mercury currently covers California worksites (8 CCR §3395 / §3396). Support for the six other states
              with their own OSHA-approved heat-illness standards — Oregon and Washington next — is on the roadmap.
            </p>
          </div>
        </div>
      </section>

      {/* Positioning strip */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <p className="max-w-3xl text-lg text-foreground">
            <span className="font-semibold">This is not &ldquo;AI tells you if it&rsquo;s hot.&rdquo;</span>{" "}
            <span className="text-muted">
              A written rules engine is the only thing that reads a temperature and produces a compliance status. AI is
              used once, at the end, to phrase that decision as one clear sentence — and the app works fully without it.
            </span>
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold text-foreground">Everything a supervisor needs, nothing they don&rsquo;t</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-border bg-surface p-5">
              <h3 className="text-base font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold text-foreground">How it works</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-xl border border-border bg-background p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground">
                  {s.n}
                </span>
                <h3 className="mt-3 text-base font-semibold text-foreground">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Regulation coverage */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold text-foreground">Grounded in the actual regulation</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-6">
            <h3 className="text-base font-semibold text-foreground">8 CCR §3395 — Outdoor</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>Shade required above 80°F; available on request below.</li>
              <li>High-heat procedures at 95°F.</li>
              <li>Agriculture-only 10-minute cool-down rest every 2 hours at 95°F.</li>
              <li>Acclimatization observation for new and returning employees.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-border bg-surface p-6">
            <h3 className="text-base font-semibold text-foreground">8 CCR §3396 — Indoor</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>Water, cool-down area and monitoring at 82°F.</li>
              <li>Engineering and administrative controls at 87°F.</li>
              <li>82°F tier for heat-restrictive clothing or high radiant heat.</li>
              <li>States plainly when an input is missing rather than guessing.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-brand">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-bold text-brand-foreground">Put the rule on the screen, not in a binder.</h2>
          <Link
            href="/signup"
            className="rounded-md bg-surface px-5 py-3 text-sm font-semibold text-brand hover:bg-background"
          >
            Create your workspace
          </Link>
        </div>
      </section>
    </>
  );
}
