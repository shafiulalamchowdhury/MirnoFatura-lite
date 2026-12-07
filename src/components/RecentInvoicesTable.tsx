"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, Eye, Pencil, QrCode } from "lucide-react";
import type { InvoiceListItem } from "@/lib/db/invoices";
import { MoneyAmount } from "@/components/MoneyAmount";
import { PdfDownloadButton } from "@/components/PdfDownloadButton";
import { StatusDotBadge } from "@/components/StatusDotBadge";
import { RowActionMenu } from "@/components/RowActionMenu";

export function RecentInvoicesTable({
  invoices,
}: {
  invoices: InvoiceListItem[];
}) {
  const router = useRouter();
  const [pdfError, setPdfError] = useState<string | null>(null);

  const handleMarkPaid = async (id: string) => {
    setPdfError(null);
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_status", status: "paid" }),
    });
    if (!res.ok) {
      setPdfError("Could not update invoice status.");
      return;
    }
    router.refresh();
  };

  const handleDuplicate = async (id: string) => {
    setPdfError(null);
    const res = await fetch(`/api/invoices/${id}/duplicate`, {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPdfError(data.error || "Could not duplicate invoice.");
      return;
    }
    router.push(`/invoices/${data.invoice.id}/edit`);
  };

  return (
    <div className="space-y-3">
      {pdfError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
        >
          {pdfError}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-black/[0.08] text-[11px] font-medium uppercase tracking-wider text-[#878b92]">
              <th className="px-4 py-2.5">Invoice</th>
              <th className="px-4 py-2.5">Client</th>
              <th className="px-4 py-2.5">Issued</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
              <th className="px-4 py-2.5 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06]">
            {invoices.map((inv) => (
              <tr key={inv.id} className="group hover:bg-[#faf9f6]">
                <td className="px-4 py-3 font-mono text-[13px] font-semibold text-[#121417]">
                  <Link
                    href={`/invoices/${inv.id}`}
                    className="inline-flex items-center gap-1.5 text-[#121417] no-underline hover:underline"
                  >
                    <span>{inv.invoice_number}</span>
                    {inv.zatca_qr_tlv && (
                      <QrCode
                        className="size-3.5 text-[#64686e]"
                        aria-label="ZATCA Phase 1 QR"
                      />
                    )}
                  </Link>
                </td>
                <td className="px-4 py-3 text-[#121417]">
                  {inv.buyer_name_en}
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#64686e]">
                  {inv.issue_date.slice(0, 10)}
                </td>
                <td className="px-4 py-3">
                  <StatusDotBadge status={inv.status} />
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#121417]">
                  <MoneyAmount amount={inv.grand_total} currency={inv.currency} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <PdfDownloadButton
                      invoiceId={inv.id}
                      invoiceNumber={inv.invoice_number}
                      onError={setPdfError}
                    />
                    <RowActionMenu
                      label={`Actions for ${inv.invoice_number}`}
                      actions={[
                        {
                          label: "View invoice",
                          href: `/invoices/${inv.id}`,
                          icon: <Eye className="size-3.5" aria-hidden="true" />,
                        },
                        {
                          label: "Edit",
                          href: `/invoices/${inv.id}/edit`,
                          icon: (
                            <Pencil className="size-3.5" aria-hidden="true" />
                          ),
                        },
                        ...(inv.status !== "paid" && inv.status !== "cancelled"
                          ? [
                              {
                                label: "Mark as paid",
                                onSelect: () => void handleMarkPaid(inv.id),
                                icon: (
                                  <CheckCircle2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                ),
                              },
                            ]
                          : []),
                        {
                          label: "Duplicate",
                          onSelect: () => void handleDuplicate(inv.id),
                          icon: (
                            <Copy className="size-3.5" aria-hidden="true" />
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
  );
}
