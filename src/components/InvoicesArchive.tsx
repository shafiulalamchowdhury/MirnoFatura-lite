"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { InvoiceListItem } from "@/lib/db/invoices";
import type { InvoiceStatus, ProfileRow } from "@/lib/db/schema";
import { roundMoney } from "@/lib/invoice-math";
import { CurrencyBadge, MoneyAmount } from "@/components/MoneyAmount";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PdfDownloadButton } from "@/components/PdfDownloadButton";
import { StatusDotBadge } from "@/components/StatusDotBadge";
import { RowActionMenu } from "@/components/RowActionMenu";

interface InvoicesArchiveProps {
  initialInvoices: InvoiceListItem[];
  profiles: ProfileRow[];
  initialProfileId: string;
}

export function InvoicesArchive({
  initialInvoices,
  profiles,
  initialProfileId,
}: InvoicesArchiveProps) {
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceListItem[]>(initialInvoices);
  const [search, setSearch] = useState("");
  const [profileId, setProfileId] = useState(initialProfileId);
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InvoiceListItem | null>(
    null
  );
  const didMountRef = useRef(false);

  const fetchInvoices = async (overrides?: {
    search?: string;
    profileId?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) => {
    setIsLoading(true);
    try {
      const q = overrides?.search ?? search;
      const p = overrides?.profileId ?? profileId;
      const s = overrides?.status ?? statusFilter;
      const df = overrides?.dateFrom ?? dateFrom;
      const dt = overrides?.dateTo ?? dateTo;

      const params = new URLSearchParams();
      if (q.trim()) params.set("search", q.trim());
      if (p && p !== "all") params.set("profileId", p);
      if (s && s !== "all") params.set("status", s);
      if (df) params.set("dateFrom", df);
      if (dt) params.set("dateTo", dt);

      const res = await fetch(`/api/invoices?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setInvoices(data.invoices);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchInvoices();
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, profileId, statusFilter, dateFrom, dateTo]);

  const handleReset = () => {
    setSearch("");
    setProfileId("all");
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleStatusChange = async (
    inv: InvoiceListItem,
    nextStatus: InvoiceStatus
  ) => {
    setErrorMessage(null);
    const res = await fetch(`/api/invoices/${inv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_status", status: nextStatus }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErrorMessage(data.error || "Failed to update status.");
      return;
    }
    await fetchInvoices();
    setStatusMessage(
      `Updated ${inv.invoice_number} to "${nextStatus.replace("_", " ")}".`
    );
  };

  const handleDuplicate = async (inv: InvoiceListItem) => {
    setErrorMessage(null);
    const res = await fetch(`/api/invoices/${inv.id}/duplicate`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMessage(data.error || "Failed to duplicate invoice.");
      return;
    }
    router.push(`/invoices/${data.invoice.id}/edit`);
    router.refresh();
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setErrorMessage(null);

    const res = await fetch(`/api/invoices/${target.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErrorMessage(data.error || "Failed to delete invoice.");
      return;
    }
    await fetchInvoices();
    setStatusMessage(`Deleted invoice ${target.invoice_number}.`);
  };

  const currencySummaries = useMemo(() => {
    const map = new Map<
      string,
      { total: number; vat: number; unpaid: number }
    >();
    for (const inv of invoices) {
      if (inv.status === "cancelled" || inv.invoice_type === "quotation") {
        continue;
      }
      const entry = map.get(inv.currency) ?? { total: 0, vat: 0, unpaid: 0 };
      entry.total = roundMoney(entry.total + inv.grand_total);
      entry.vat = roundMoney(entry.vat + inv.vat_total);
      if (inv.status === "issued" || inv.status === "partially_paid") {
        entry.unpaid = roundMoney(
          entry.unpaid + Math.max(0, inv.grand_total - inv.amount_paid)
        );
      }
      map.set(inv.currency, entry);
    }

    if (map.size === 0) {
      const fallbackCurrency = profiles[0]?.currency ?? "SAR";
      return [{ currency: fallbackCurrency, total: 0, vat: 0, unpaid: 0 }];
    }

    return Array.from(map.entries()).map(([currency, sums]) => ({
      currency,
      ...sums,
    }));
  }, [invoices, profiles]);

  const hasFilters =
    Boolean(search) ||
    profileId !== "all" ||
    statusFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#121417]">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-[#5c6066]">
            {invoices.length}{" "}
            {invoices.length === 1 ? "document" : "documents"} shown
            {isLoading ? " • updating…" : ""}
          </p>
        </div>
        <Link
          href={
            profileId !== "all"
              ? `/invoices/new?profileId=${profileId}`
              : "/invoices/new"
          }
          className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg bg-[#14171a] px-3.5 py-2 text-[13px] font-semibold text-white no-underline transition hover:bg-[#262b30] sm:self-auto"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>New Invoice</span>
        </Link>
      </header>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-white px-4 py-2.5 text-sm text-[#121417]"
        >
          <span className="flex items-center gap-2">
            <Check className="size-4 text-[#166534]" aria-hidden="true" />
            {statusMessage}
          </span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss status message"
            className="rounded p-1 text-[#64686e] hover:bg-black/5"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <search className="rounded-xl border border-black/[0.09] bg-white p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchInvoices();
          }}
          className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_auto_auto]"
        >
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 size-3.5 text-[#878b92]"
              aria-hidden="true"
            />
            <label htmlFor="inv-search" className="sr-only">
              Search invoices
            </label>
            <input
              id="inv-search"
              name="search"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search number, client, or profile..."
              className="min-h-9 w-full rounded-lg border border-black/10 bg-[#faf9f6] py-1.5 pl-8 pr-3 text-[13px] text-[#121417] placeholder:text-[#878b92]"
            />
          </div>

          <div>
            <label htmlFor="inv-filter-profile" className="sr-only">
              Filter by profile
            </label>
            <select
              id="inv-filter-profile"
              name="profileId"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="min-h-9 w-full rounded-lg border border-black/10 bg-[#faf9f6] px-2.5 py-1.5 text-[13px] text-[#121417]"
            >
              <option value="all">All Profiles</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name_en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="inv-filter-status" className="sr-only">
              Filter by status
            </label>
            <select
              id="inv-filter-status"
              name="status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-9 w-full rounded-lg border border-black/10 bg-[#faf9f6] px-2.5 py-1.5 text-[13px] text-[#121417]"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="issued">Issued</option>
              <option value="paid">Paid</option>
              <option value="partially_paid">Partial</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="inv-date-from" className="sr-only">
              From date
            </label>
            <input
              id="inv-date-from"
              name="dateFrom"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-9 rounded-lg border border-black/10 bg-[#faf9f6] px-2 py-1 text-xs text-[#121417]"
            />
            <span className="text-xs text-[#878b92]">–</span>
            <label htmlFor="inv-date-to" className="sr-only">
              To date
            </label>
            <input
              id="inv-date-to"
              name="dateTo"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="min-h-9 rounded-lg border border-black/10 bg-[#faf9f6] px-2 py-1 text-xs text-[#121417]"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-9 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#5c6066] hover:bg-[#f5f4f0] hover:text-[#121417]"
            >
              Reset
            </button>
          )}
        </form>
      </search>

      {/* Unified Filtered Summary Strip */}
      {invoices.length > 0 && (
        <div className="space-y-2">
          {currencySummaries.map((summary) => (
            <div
              key={summary.currency}
              className="grid divide-y divide-black/[0.06] overflow-hidden rounded-xl border border-black/[0.08] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
            >
              <div className="px-4 py-3">
                <p className="text-[11px] font-medium text-[#64686e]">
                  Invoiced (<CurrencyBadge currency={summary.currency} />)
                </p>
                <p className="mt-0.5 text-base font-semibold tabular-nums text-[#121417]">
                  <MoneyAmount
                    amount={summary.total}
                    currency={summary.currency}
                  />
                </p>
              </div>
              <div className="px-4 py-3">
                <p className="text-[11px] font-medium text-[#64686e]">
                  VAT Collected
                </p>
                <p className="mt-0.5 text-base font-semibold tabular-nums text-[#121417]">
                  <MoneyAmount amount={summary.vat} currency={summary.currency} />
                </p>
              </div>
              <div className="px-4 py-3">
                <p className="text-[11px] font-medium text-[#64686e]">
                  Outstanding
                </p>
                <p className="mt-0.5 text-base font-semibold tabular-nums text-[#92400e]">
                  <MoneyAmount
                    amount={summary.unpaid}
                    currency={summary.currency}
                  />
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Invoices Table */}
      {invoices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 bg-white p-10 text-center">
          <FileText
            className="mx-auto size-7 text-[#878b92]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[#5c6066]">
            {hasFilters
              ? "No invoices match your current filters."
              : "No saved invoices yet."}
          </p>
          {!hasFilters && (
            <Link
              href="/invoices/new"
              className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#14171a] px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-[#262b30]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Create Your First Invoice</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-black/[0.09] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.08] bg-[#faf9f6] text-[11px] font-medium uppercase tracking-wider text-[#64686e]">
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5">Profile</th>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3 align-top">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#121417] no-underline hover:underline"
                      >
                        <span>{inv.invoice_number}</span>
                        {inv.zatca_qr_tlv && (
                          <QrCode
                            className="size-3.5 text-[#64686e]"
                            aria-label="ZATCA Phase 1 QR"
                          />
                        )}
                      </Link>
                      <div className="text-[11px] capitalize text-[#878b92]">
                        {inv.invoice_type.replace("_", " ")} •{" "}
                        {inv.language_mode.toUpperCase()}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-[#5c6066]">
                      {inv.profile_name_en}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-[#121417]">
                        {inv.buyer_name_en}
                      </div>
                      {inv.buyer_name_ar && (
                        <div dir="rtl" className="text-xs text-[#64686e]">
                          {inv.buyer_name_ar}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-xs tabular-nums text-[#64686e]">
                      {inv.issue_date.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <StatusDotBadge status={inv.status} />
                    </td>
                    <td className="px-4 py-3 text-right align-top font-semibold tabular-nums text-[#121417]">
                      <div>
                        <MoneyAmount
                          amount={inv.grand_total}
                          currency={inv.currency}
                        />
                      </div>
                      {inv.status === "partially_paid" &&
                        inv.amount_paid > 0 && (
                          <div className="text-[11px] font-normal text-[#64686e]">
                            Paid{" "}
                            <MoneyAmount
                              amount={inv.amount_paid}
                              currency={inv.currency}
                            />
                          </div>
                        )}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <div className="inline-flex items-center gap-1">
                        <PdfDownloadButton
                          invoiceId={inv.id}
                          invoiceNumber={inv.invoice_number}
                          onError={setErrorMessage}
                        />
                        <RowActionMenu
                          label={`Actions for ${inv.invoice_number}`}
                          actions={[
                            {
                              label: "View",
                              href: `/invoices/${inv.id}`,
                              icon: (
                                <Eye className="size-3.5" aria-hidden="true" />
                              ),
                            },
                            {
                              label: "Edit",
                              href: `/invoices/${inv.id}/edit`,
                              icon: (
                                <Pencil
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              ),
                            },
                            ...(inv.status !== "paid"
                              ? [
                                  {
                                    label: "Mark paid",
                                    onSelect: () =>
                                      void handleStatusChange(inv, "paid"),
                                    icon: (
                                      <CheckCircle2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    ),
                                  },
                                ]
                              : [
                                  {
                                    label: "Mark issued",
                                    onSelect: () =>
                                      void handleStatusChange(inv, "issued"),
                                    icon: (
                                      <CheckCircle2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    ),
                                  },
                                ]),
                            {
                              label: "Duplicate",
                              onSelect: () => void handleDuplicate(inv),
                              icon: (
                                <Copy className="size-3.5" aria-hidden="true" />
                              ),
                            },
                            {
                              label: "Delete",
                              danger: true,
                              onSelect: () => setDeleteTarget(inv),
                              icon: (
                                <Trash2
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              ),
                            },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Invoice?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete invoice ${deleteTarget.invoice_number} for "${deleteTarget.buyer_name_en}"?`
            : ""
        }
        confirmLabel="Delete Invoice"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
