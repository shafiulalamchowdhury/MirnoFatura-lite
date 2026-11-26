"use client";

import { useState } from "react";
import { Download } from "lucide-react";

interface PdfDownloadButtonProps {
  invoiceId: string;
  invoiceNumber: string;
  label?: string;
  variant?: "primary" | "subtle";
  onError?: (message: string) => void;
}

export function PdfDownloadButton({
  invoiceId,
  invoiceNumber,
  label = "PDF",
  variant = "subtle",
  onError,
}: PdfDownloadButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/pdf`, {
        cache: "no-store",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not export PDF.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoiceNumber.replace(/[^a-zA-Z0-9._-]+/g, "_")}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not export PDF.";
      if (onError) onError(msg);
    } finally {
      setIsDownloading(false);
    }
  };

  const classes =
    variant === "primary"
      ? "inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#14171a] px-3.5 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[#262b30] disabled:opacity-60"
      : "inline-flex min-h-8 items-center gap-1.5 rounded-md border border-black/[0.1] bg-white px-2.5 py-1 text-xs font-medium text-[#121417] transition hover:bg-[#f5f4f0] disabled:opacity-60";

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isDownloading}
      className={classes}
    >
      <Download className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{isDownloading ? "Exporting..." : label}</span>
    </button>
  );
}
