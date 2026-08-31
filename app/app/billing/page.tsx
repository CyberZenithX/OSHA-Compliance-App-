import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageHeader from "@/components/app/PageHeader";
import StatCard from "@/components/app/StatCard";
import { getSessionContext } from "@/lib/auth";
import { listInvoices } from "@/lib/db/orgs";
import { countReadingsForOrgSince } from "@/lib/db/readings";
import { countWorksites } from "@/lib/db/worksites";

export const metadata: Metadata = { title: "Billing" };

const PLAN_LABEL: Record<string, string> = {
  trial: "Trial",
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

const PLAN_WORKSITE_LIMIT: Record<string, number> = {
  trial: 1,
  starter: 1,
  pro: 25,
  enterprise: 1000,
};

function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
}

export default async function BillingPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  const [invoices, readingsThisMonth, worksiteCount] = await Promise.all([
    listInvoices(ctx.org.id),
    countReadingsForOrgSince(ctx.org.id, 30),
    countWorksites(ctx.org.id),
  ]);

  const worksiteLimit = PLAN_WORKSITE_LIMIT[ctx.org.plan] ?? 1;

  return (
    <>
      <PageHeader title="Billing" description="Plan, usage, and invoices for your workspace." />

      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Current plan</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{PLAN_LABEL[ctx.org.plan] ?? ctx.org.plan}</p>
            <p className="mt-1 text-sm text-muted">
              {ctx.org.planRenewsAt
                ? `Renews ${formatDate(ctx.org.planRenewsAt)}`
                : "No renewal date on file"}{" "}
              · {ctx.org.planSeats} seats
            </p>
          </div>
          <Link
            href="/pricing"
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background"
          >
            Change plan
          </Link>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard
          label="Worksites"
          value={`${worksiteCount} / ${worksiteLimit}`}
          hint="included in plan"
        />
        <StatCard label="Readings (30d)" value={readingsThisMonth} hint="FortyGuard pulls" />
        <StatCard label="Seats" value={ctx.org.planSeats} />
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-foreground">Invoices</h2>
      {invoices.length === 0 ? (
        <p className="text-sm text-muted">No invoices yet.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-semibold">Invoice</th>
                <th className="px-4 py-3 font-semibold">Period</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground">{inv.number}</td>
                  <td className="px-4 py-3 text-muted">
                    {formatDate(inv.periodStart)} – {formatDate(inv.periodEnd)}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-foreground">{formatMoney(inv.amountCents)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-status-normal-bg px-2 py-0.5 text-xs font-semibold text-status-normal">
                      {inv.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-6 text-xs text-muted">
        Prototype billing — invoices are sample data and no payment method is charged.
      </p>
    </>
  );
}
