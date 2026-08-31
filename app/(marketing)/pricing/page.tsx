import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Simple per-worksite pricing for Mercury, the OSHA heat compliance app.",
};

const TIERS = [
  {
    name: "Starter",
    price: "$0",
    cadence: "for 14 days",
    blurb: "Try Mercury on one real worksite.",
    cta: "Start free",
    featured: false,
    features: ["1 worksite", "Live conditions + rules engine", "Timestamped activity log", "CSV export"],
  },
  {
    name: "Pro",
    price: "$249",
    cadence: "per month",
    blurb: "For a contractor running multiple crews.",
    cta: "Start free trial",
    featured: true,
    features: [
      "Up to 25 worksites",
      "Everything in Starter",
      "Multi-site dashboard",
      "Team members & roles",
      "Printable compliance reports",
      "Email & SMS alert routing",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    cadence: "annual",
    blurb: "Multi-region operations and procurement.",
    cta: "Contact sales",
    featured: false,
    features: [
      "Unlimited worksites",
      "Everything in Pro",
      "SSO & audit export",
      "Dedicated support",
      "Custom retention",
    ],
  },
];

export default function PricingPage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold text-foreground">Pricing</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Priced per worksite, billed monthly. Every plan includes the full deterministic rules engine — the compliance
        decision is never gated behind a tier.
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`flex flex-col rounded-xl border bg-surface p-6 ${
              tier.featured ? "border-brand ring-1 ring-brand" : "border-border"
            }`}
          >
            {tier.featured && (
              <span className="mb-3 w-fit rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-brand-foreground">
                Most popular
              </span>
            )}
            <h2 className="text-lg font-semibold text-foreground">{tier.name}</h2>
            <p className="mt-1 text-sm text-muted">{tier.blurb}</p>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-3xl font-bold text-foreground">{tier.price}</span>
              <span className="text-sm text-muted">{tier.cadence}</span>
            </div>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-muted">
              {tier.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span aria-hidden className="text-status-normal">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className={`mt-6 rounded-md px-4 py-2.5 text-center text-sm font-semibold ${
                tier.featured
                  ? "bg-brand text-brand-foreground"
                  : "border border-border bg-surface text-foreground hover:bg-background"
              }`}
            >
              {tier.cta}
            </Link>
          </div>
        ))}
      </div>

      <p className="mt-10 text-xs text-muted">
        Prototype pricing shown for demonstration. FortyGuard and Gemini API usage may be billed separately depending on
        your keys.
      </p>
    </section>
  );
}
