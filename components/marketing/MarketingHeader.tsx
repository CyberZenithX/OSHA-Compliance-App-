import Link from "next/link";

export default function MarketingHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="text-sm font-semibold tracking-wide text-brand">
          MERCURY <span className="font-normal text-muted">· OSHA Heat Compliance</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/pricing"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-background"
          >
            Pricing
          </Link>
          <Link
            href="/login"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-background"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground"
          >
            Start free
          </Link>
        </nav>
      </div>
    </header>
  );
}
