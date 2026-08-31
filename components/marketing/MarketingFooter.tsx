import Link from "next/link";

export default function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          <span className="font-semibold text-brand">MERCURY</span> — OSHA Heat Compliance App. Built for California
          §3395 / §3396.
        </p>
        <nav className="flex gap-4">
          <Link href="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
          <Link href="/login" className="hover:text-foreground">
            Log in
          </Link>
          <a href="https://www.dir.ca.gov/title8/3395.html" className="hover:text-foreground" target="_blank" rel="noreferrer">
            §3395
          </a>
          <a href="https://www.dir.ca.gov/title8/3396.html" className="hover:text-foreground" target="_blank" rel="noreferrer">
            §3396
          </a>
        </nav>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 text-xs leading-relaxed text-muted sm:px-6">
        Compliance guidance is based on the currently effective California Code of Regulations Title 8 §§3395 and 3396 and
        is not a substitute for an employer&apos;s Heat Illness Prevention Plan or professional advice. Temperature
        readings are model-based estimates.
      </div>
    </footer>
  );
}
