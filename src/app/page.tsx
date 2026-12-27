import Link from "next/link";
import { ArrowRight, Building2, Plus, Users } from "lucide-react";
import { listProfiles } from "@/lib/db/profiles";
import {
  getDashboardFinancialStats,
  listInvoices,
} from "@/lib/db/invoices";
import { getActiveProfileId } from "@/lib/active-profile";
import { CurrencyBadge, MoneyAmount } from "@/components/MoneyAmount";
import { RecentInvoicesTable } from "@/components/RecentInvoicesTable";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ profileId?: string }>;
}) {
  const { profileId } = await searchParams;
  const profiles = listProfiles();
  const activeProfileId = await getActiveProfileId(profiles, profileId);
  const activeProfile =
    activeProfileId !== "all"
      ? profiles.find((p) => p.id === activeProfileId) ?? null
      : null;

  const currencySummaries = getDashboardFinancialStats(activeProfileId);
  const recentInvoices = listInvoices({
    profileId: activeProfileId === "all" ? undefined : activeProfileId,
  }).slice(0, 6);

  const isFirstRun = profiles.length === 0;
  const newInvoiceHref = activeProfile
    ? `/invoices/new?profileId=${activeProfile.id}`
    : "/invoices/new";

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#121417]">
            Overview
          </h1>
          <p className="mt-1 text-sm text-[#5c6066]">
            {activeProfile
              ? `Showing activity for ${activeProfile.name_en}.`
              : "All business profiles across your workspace."}
          </p>
        </div>

        {!isFirstRun && (
          <Link
            href={newInvoiceHref}
            className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg bg-[#14171a] px-3.5 py-2 text-[13px] font-semibold text-white no-underline transition hover:bg-[#262b30] sm:self-auto"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>New Invoice</span>
          </Link>
        )}
      </header>

      {isFirstRun ? (
        <section className="rounded-xl border border-black/[0.09] bg-white p-8 sm:p-10">
          <div className="max-w-lg space-y-3">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#121417]">
              Welcome to MirnoFatura (Lite)
            </h2>
            <p className="text-sm leading-relaxed text-[#5c6066]">
              Start by setting up your first business profile with your logo,
              address, CR &amp; VAT numbers. Once ready, you can issue bilingual
              or single-language PDF invoices offline.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link
                href="/profiles"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#14171a] px-4 py-2 text-[13px] font-semibold text-white no-underline transition hover:bg-[#262b30]"
              >
                <Building2 className="size-4" aria-hidden="true" />
                <span>Create Business Profile</span>
              </Link>
              <Link
                href="/clients"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-black/15 bg-white px-4 py-2 text-[13px] font-medium text-[#121417] no-underline transition hover:bg-[#f5f4f0]"
              >
                <Users className="size-4" aria-hidden="true" />
                <span>Add Clients</span>
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Unified Metrics Strip (hairline dividers, no stacked card boxes) */}
          <section aria-label="Financial summary" className="space-y-3">
            {currencySummaries.map((stats) => (
              <div
                key={stats.currency}
                className="overflow-hidden rounded-xl border border-black/[0.09] bg-white"
              >
                {currencySummaries.length > 1 && (
                  <div className="border-b border-black/[0.06] bg-[#faf9f6] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5c6066]">
                    <CurrencyBadge currency={stats.currency} />
                  </div>
                )}
                <div className="grid divide-y divide-black/[0.07] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#64686e]">
                      Invoiced
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-[#121417]">
                      <MoneyAmount
                        amount={stats.totalInvoiced}
                        currency={stats.currency}
                      />
                    </p>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#64686e]">
                      Collected
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-[#166534]">
                      <MoneyAmount
                        amount={stats.totalPaid}
                        currency={stats.currency}
                      />
                    </p>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#64686e]">
                      Outstanding
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-[#92400e]">
                      <MoneyAmount
                        amount={stats.totalUnpaid}
                        currency={stats.currency}
                      />
                    </p>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#64686e]">
                      VAT Total
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-[#121417]">
                      <MoneyAmount
                        amount={stats.totalVat}
                        currency={stats.currency}
                      />
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Recent Invoices Sheet */}
          <section className="overflow-hidden rounded-xl border border-black/[0.09] bg-white">
            <div className="flex items-center justify-between border-b border-black/[0.07] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#121417]">
                Recent Invoices
              </h2>
              <Link
                href="/invoices"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5c6066] no-underline hover:text-[#121417]"
              >
                <span>View all</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentInvoices.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#5c6066]">
                No invoices yet.{" "}
                <Link
                  href={newInvoiceHref}
                  className="font-semibold text-[#121417] underline underline-offset-4"
                >
                  Create your first invoice
                </Link>
                .
              </div>
            ) : (
              <RecentInvoicesTable invoices={recentInvoices} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
