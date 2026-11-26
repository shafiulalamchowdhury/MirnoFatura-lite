"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Pencil,
  Printer,
  Trash2,
} from "lucide-react";
import type { InvoiceStatus } from "@/lib/db/schema";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PdfDownloadButton } from "@/components/PdfDownloadButton";

interface InvoiceActionsProps {
  invoiceId: string;
  invoiceNumber: string;
  status: InvoiceStatus;
}

export function InvoiceActions({
  invoiceId,
  invoiceNumber,
  status,
}: InvoiceActionsProps) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleMarkPaid = async () => {
    setBusyAction("paid");
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_status", status: "paid" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to update status.");
      }
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to mark invoice as paid."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDuplicate = async () => {
    setBusyAction("duplicate");
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to duplicate invoice.");
      }
      router.push(`/invoices/${data.invoice.id}/edit`);
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to duplicate invoice."
      );
      setBusyAction(null);
    }
  };

  const handleDeleteConfirm = async () => {
    setConfirmDelete(false);
    setBusyAction("delete");
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete invoice.");
      }
      router.push("/invoices");
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete invoice."
      );
      setBusyAction(null);
    }
  };

  return (
    <div className="no-print space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <PdfDownloadButton
          invoiceId={invoiceId}
          invoiceNumber={invoiceNumber}
          label="Download PDF"
          variant="primary"
          onError={setActionError}
        />

        <a
          href={`/api/invoices/${invoiceId}/pdf?disposition=inline`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] no-underline hover:bg-[#f5f4f0]"
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span>Open PDF</span>
        </a>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0]"
        >
          <Printer className="size-3.5" aria-hidden="true" />
          <span>Print</span>
        </button>

        {status !== "paid" && status !== "cancelled" && (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleMarkPaid()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#166534] hover:bg-[#f5f4f0] disabled:opacity-60"
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>{busyAction === "paid" ? "Updating..." : "Mark Paid"}</span>
          </button>
        )}

        <Link
          href={`/invoices/${invoiceId}/edit`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] no-underline hover:bg-[#f5f4f0]"
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          <span>Edit</span>
        </Link>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => void handleDuplicate()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0] disabled:opacity-60"
        >
          <Copy className="size-3.5" aria-hidden="true" />
          <span>
            {busyAction === "duplicate" ? "Copying..." : "Duplicate"}
          </span>
        </button>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => setConfirmDelete(true)}
          aria-label={`Delete invoice ${invoiceNumber}`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#b91c1c] hover:bg-red-50 disabled:opacity-60"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
        >
          {actionError}
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Invoice?"
        description={`Are you sure you want to permanently delete invoice ${invoiceNumber}?`}
        confirmLabel="Delete Invoice"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
