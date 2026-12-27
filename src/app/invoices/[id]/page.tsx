import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, QrCode } from "lucide-react";
import { getInvoiceById } from "@/lib/db/invoices";
import { InvoicePreview } from "@/components/InvoicePreview";
import { InvoiceActions } from "@/components/InvoiceActions";
import { StatusDotBadge } from "@/components/StatusDotBadge";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = getInvoiceById(id);

  if (!detail) {
    notFound();
  }

  const { invoice, items } = detail;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] no-underline hover:bg-[#f5f4f0]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Invoices</span>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold text-[#121417]">
                {invoice.invoice_number}
              </h1>
              <StatusDotBadge status={invoice.status} />
              {invoice.zatca_qr_tlv && (
                <span className="inline-flex items-center gap-1 rounded bg-black/[0.06] px-2 py-0.5 text-[11px] font-medium text-[#121417]">
                  <QrCode className="size-3" aria-hidden="true" />
                  ZATCA QR
                </span>
              )}
              {invoice.is_headless === 1 && (
                <span className="inline-flex items-center rounded bg-black/[0.06] px-2 py-0.5 font-mono text-[11px] font-medium text-[#121417]">
                  Headless • {invoice.headless_top_mm} mm top
                  {invoice.headless_bottom_mm > 0
                    ? ` / ${invoice.headless_bottom_mm} mm bottom`
                    : ""}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#5c6066]">
              Issued {invoice.issue_date.slice(0, 10)} • {invoice.buyer_name_en}
            </p>
          </div>
        </div>

        <InvoiceActions
          invoiceId={invoice.id}
          invoiceNumber={invoice.invoice_number}
          status={invoice.status}
        />
      </div>

      {/* Desk surface framing the A4 sheet */}
      <div className="rounded-2xl bg-[#e9e6de] p-4 sm:p-8 print:rounded-none print:bg-transparent print:p-0">
        <div className="mx-auto max-w-[780px] print:max-w-none">
          <InvoicePreview
            data={{
              invoice_number: invoice.invoice_number,
              invoice_type: invoice.invoice_type,
              status: invoice.status,
              issue_date: invoice.issue_date,
              due_date: invoice.due_date,
              currency: invoice.currency,
              language_mode: invoice.language_mode,
              zatca_qr_enabled: invoice.zatca_qr_enabled === 1,
              zatca_qr_tlv: invoice.zatca_qr_tlv,
              is_headless: invoice.is_headless === 1,
              headless_top_mm: invoice.headless_top_mm,
              headless_bottom_mm: invoice.headless_bottom_mm,
              quantity_label: invoice.quantity_label,
              seller_name_en: invoice.seller_name_en,
              seller_name_ar: invoice.seller_name_ar,
              seller_vat_number: invoice.seller_vat_number,
              seller_cr_number: invoice.seller_cr_number,
              seller_address_en: invoice.seller_address_en,
              seller_address_ar: invoice.seller_address_ar,
              seller_logo_path: invoice.seller_logo_path,
              seller_stamp_path: invoice.seller_stamp_path,
              seller_bank_details: invoice.seller_bank_details,
              buyer_name_en: invoice.buyer_name_en,
              buyer_name_ar: invoice.buyer_name_ar,
              buyer_vat_number: invoice.buyer_vat_number,
              buyer_cr_number: invoice.buyer_cr_number,
              buyer_address_en: invoice.buyer_address_en,
              buyer_address_ar: invoice.buyer_address_ar,
              buyer_email: invoice.buyer_email,
              buyer_phone: invoice.buyer_phone,
              subtotal: invoice.subtotal,
              discount_total: invoice.discount_total,
              vat_total: invoice.vat_total,
              grand_total: invoice.grand_total,
              amount_paid: invoice.amount_paid,
              notes_en: invoice.notes_en,
              notes_ar: invoice.notes_ar,
              payment_terms: invoice.payment_terms,
              items,
            }}
          />
        </div>
      </div>
    </div>
  );
}
