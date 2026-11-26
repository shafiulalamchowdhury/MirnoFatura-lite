import type { InvoiceStatus } from "@/lib/db/schema";

const STATUS_META: Record<
  InvoiceStatus,
  { label: string; dot: string; text: string }
> = {
  draft: {
    label: "Draft",
    dot: "bg-[#878b92]",
    text: "text-[#5c6066]",
  },
  issued: {
    label: "Issued",
    dot: "bg-[#2563eb]",
    text: "text-[#1e40af]",
  },
  paid: {
    label: "Paid",
    dot: "bg-[#16a34a]",
    text: "text-[#166534]",
  },
  partially_paid: {
    label: "Partial",
    dot: "bg-[#d97706]",
    text: "text-[#92400e]",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-[#dc2626]",
    text: "text-[#991b1b]",
  },
};

export function StatusDotBadge({ status }: { status: InvoiceStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.draft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.text}`}
    >
      <span
        className={`size-1.5 shrink-0 rounded-full ${meta.dot}`}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}
