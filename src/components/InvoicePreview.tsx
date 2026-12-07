"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { InvoiceType, LanguageMode } from "@/lib/db/schema";
import {
  getQuantityColumnLabels,
  resolveInvoicePageMarginsMm,
  type QuantityLabelMode,
} from "@/lib/invoice-math";
import { CurrencyBadge, MoneyAmount } from "@/components/MoneyAmount";

export interface PreviewLineItem {
  description_en?: string | null;
  description_ar?: string | null;
  quantity: number;
  unit_price: number;
  discount: number;
  vat_rate: number;
  vat_amount: number;
  line_total: number;
}

export interface InvoicePreviewData {
  invoice_number: string;
  invoice_type: InvoiceType;
  status: string;
  issue_date: string;
  due_date?: string | null;
  currency: string;
  language_mode: LanguageMode;
  zatca_qr_enabled: boolean;
  zatca_qr_tlv: string | null;
  is_headless?: boolean;
  headless_top_mm?: number;
  headless_bottom_mm?: number;
  quantity_label?: QuantityLabelMode;
  seller_name_en: string;
  seller_name_ar?: string | null;
  seller_vat_number?: string | null;
  seller_cr_number?: string | null;
  seller_address_en?: string | null;
  seller_address_ar?: string | null;
  seller_logo_path?: string | null;
  seller_stamp_path?: string | null;
  seller_bank_details?: string | null;
  buyer_name_en?: string | null;
  buyer_name_ar?: string | null;
  buyer_vat_number?: string | null;
  buyer_cr_number?: string | null;
  buyer_address_en?: string | null;
  buyer_address_ar?: string | null;
  buyer_email?: string | null;
  buyer_phone?: string | null;
  subtotal: number;
  discount_total: number;
  vat_total: number;
  grand_total: number;
  amount_paid?: number;
  notes_en?: string | null;
  notes_ar?: string | null;
  payment_terms?: string | null;
  items: PreviewLineItem[];
}

const TITLES: Record<InvoiceType, { en: string; ar: string }> = {
  standard: { en: "Tax Invoice", ar: "فاتورة ضريبية" },
  simplified: { en: "Simplified Tax Invoice", ar: "فاتورة ضريبية مبسطة" },
  non_vat: { en: "Invoice", ar: "فاتورة" },
  quotation: { en: "Quotation", ar: "عرض سعر" },
};

function BilingualInline({
  mode,
  en,
  ar,
}: {
  mode: LanguageMode;
  en: string;
  ar: string;
}) {
  if (mode === "en") return <span>{en}</span>;
  if (mode === "ar") return <span dir="rtl">{ar}</span>;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5">
      <span>{en}</span>
      <span dir="rtl" className="font-medium text-[#5c6066]">
        {ar}
      </span>
    </span>
  );
}

function ColHeader({
  mode,
  en,
  ar,
}: {
  mode: LanguageMode;
  en: string;
  ar: string;
}) {
  if (mode === "en") return <>{en}</>;
  if (mode === "ar") return <>{ar}</>;
  return (
    <>
      <div>{en}</div>
      <div
        dir="rtl"
        className="mt-0.5 text-[10px] font-medium tracking-normal normal-case text-white/75"
      >
        {ar}
      </div>
    </>
  );
}

function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso) return "—";
  return iso.slice(0, 10);
}

export function InvoicePreview({ data }: { data: InvoicePreviewData }) {
  const [qrState, setQrState] = useState<{ tlv: string; url: string } | null>(
    null
  );
  const mode = data.language_mode;
  const isRtl = mode === "ar";
  const showEn = mode === "en" || mode === "bilingual";
  const showAr = mode === "ar" || mode === "bilingual";
  const isVatInvoice =
    data.invoice_type === "standard" || data.invoice_type === "simplified";

  const activeTlv =
    data.zatca_qr_enabled && data.zatca_qr_tlv ? data.zatca_qr_tlv : null;

  useEffect(() => {
    if (!activeTlv) return;

    let cancelled = false;
    QRCode.toDataURL(activeTlv, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 260,
      color: { dark: "#121417", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrState({ tlv: activeTlv, url });
      })
      .catch(() => {
        if (!cancelled) setQrState(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTlv]);

  const qrDataUrl =
    activeTlv && qrState?.tlv === activeTlv ? qrState.url : null;

  const titleObj = TITLES[data.invoice_type] ?? TITLES.standard;
  const amountPaid = data.amount_paid ?? 0;
  const balanceDue = Math.max(0, data.grand_total - amountPaid);
  const qtyLabels = getQuantityColumnLabels(data.quantity_label);
  const isHeadless = Boolean(data.is_headless);
  const marginsMm = resolveInvoicePageMarginsMm(
    isHeadless,
    data.headless_top_mm,
    data.headless_bottom_mm
  );
  const showBottomSpacer = isHeadless && (data.headless_bottom_mm ?? 0) > 0;
  const sheetPaddingClass = isHeadless
    ? showBottomSpacer
      ? "px-6 pt-0 pb-0 sm:px-9"
      : "px-6 pt-0 pb-6 sm:px-9 sm:pb-9"
    : "p-6 sm:p-9";

  return (
    <article
      dir={isRtl ? "rtl" : "ltr"}
      className={`border border-black/[0.08] bg-white text-[#121417] shadow-[0_14px_40px_-14px_rgba(18,20,23,0.2)] print:border-0 print:p-0 print:shadow-none ${sheetPaddingClass}`}
    >
      {isHeadless && (
        <>
          <style>{`@media print { @page { size: A4; margin: ${marginsMm.top}mm ${marginsMm.sides}mm ${marginsMm.bottom}mm ${marginsMm.sides}mm; } }`}</style>
          <div
            aria-hidden="true"
            className="no-print flex items-end justify-between overflow-hidden border-b border-dashed border-black/20 pb-1.5 text-[10px] text-[#878b92]"
            style={{ height: `${marginsMm.top}mm` }}
          >
            <span>Letterhead top space (empty on print/PDF)</span>
            <span>{marginsMm.top} mm</span>
          </div>
        </>
      )}

      {/* Swiss Ink Header */}
      {isHeadless ? (
        <header className="flex flex-wrap items-end justify-between gap-6 border-b-[1.5px] border-[#121417] pt-2 pb-4 print:pt-0">
          <div className="min-w-0">
            {showEn && (
              <p className="text-lg font-bold uppercase tracking-wider text-[#121417]">
                {titleObj.en}
              </p>
            )}
            {showAr && (
              <p dir="rtl" className="text-base font-bold text-[#121417]">
                {titleObj.ar}
              </p>
            )}
          </div>
        </header>
      ) : (
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-[1.5px] border-[#121417] pb-5">
          <div className="min-w-0 flex-1 space-y-1.5">
            {data.seller_logo_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/assets/${data.seller_logo_path}`}
                alt={data.seller_name_en || "Seller logo"}
                className="mb-2.5 max-h-14 max-w-44 object-contain"
              />
            ) : (
              <div>
                {showEn && (
                  <h2 className="text-[17px] font-bold tracking-tight text-[#121417]">
                    {data.seller_name_en || "Business Name"}
                  </h2>
                )}
                {showAr && data.seller_name_ar && (
                  <p dir="rtl" className="text-[15px] font-bold text-[#2b2f36]">
                    {data.seller_name_ar}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-0.5 text-[11px] text-[#5c6066]">
              {showEn && data.seller_address_en && (
                <p>{data.seller_address_en}</p>
              )}
              {showAr && data.seller_address_ar && (
                <p dir="rtl">{data.seller_address_ar}</p>
              )}
              {data.seller_cr_number && (
                <p>
                  <BilingualInline mode={mode} en="CR" ar="السجل التجاري" />:{" "}
                  <span className="tabular-nums">
                    {data.seller_cr_number}
                  </span>
                </p>
              )}
              {data.seller_vat_number && (
                <p>
                  <BilingualInline
                    mode={mode}
                    en="VAT No."
                    ar="الرقم الضريبي"
                  />
                  :{" "}
                  <span className="tabular-nums">
                    {data.seller_vat_number}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end text-end">
            {showEn && (
              <p className="text-lg font-bold uppercase tracking-wider text-[#121417]">
                {titleObj.en}
              </p>
            )}
            {showAr && (
              <p dir="rtl" className="text-base font-bold text-[#121417]">
                {titleObj.ar}
              </p>
            )}
          </div>
        </header>
      )}

      {/* Buyer & Metadata */}
      <section className="mt-5 grid gap-4 sm:grid-cols-[1.25fr_1fr]">
        <div className="rounded-md border border-black/10 bg-[#f7f6f2] p-3.5 text-[11px]">
          <div className="mb-1.5 flex items-baseline justify-between text-[10px] font-semibold uppercase tracking-wider text-[#64686e]">
            {showEn && <span>Bill To</span>}
            {showAr && <span dir="rtl">فاتورة إلى</span>}
          </div>
          <div className="space-y-0.5">
            {showEn && (
              <p className="text-[13.5px] font-bold text-[#121417]">
                {data.buyer_name_en || "—"}
              </p>
            )}
            {showAr && data.buyer_name_ar && (
              <p dir="rtl" className="text-[12.5px] font-bold text-[#2b2f36]">
                {data.buyer_name_ar}
              </p>
            )}
            {showEn && data.buyer_address_en && (
              <p className="text-[#5c6066]">{data.buyer_address_en}</p>
            )}
            {showAr && data.buyer_address_ar && (
              <p dir="rtl" className="text-[#5c6066]">
                {data.buyer_address_ar}
              </p>
            )}
            {data.buyer_cr_number && (
              <p className="text-[#5c6066]">
                <BilingualInline mode={mode} en="CR" ar="السجل التجاري" />:{" "}
                <span className="tabular-nums">
                  {data.buyer_cr_number}
                </span>
              </p>
            )}
            {data.buyer_vat_number && (
              <p className="text-[#5c6066]">
                <BilingualInline
                  mode={mode}
                  en="VAT No."
                  ar="الرقم الضريبي"
                />
                :{" "}
                <span className="tabular-nums">
                  {data.buyer_vat_number}
                </span>
              </p>
            )}
            {(data.buyer_email || data.buyer_phone) && (
              <p className="text-[#64686e]">
                {[data.buyer_email, data.buyer_phone].filter(Boolean).join(" • ")}
              </p>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-[1fr_auto] content-start gap-x-3 gap-y-2 rounded-md border border-black/10 p-3.5 text-[11px]">
          <dt className="font-medium text-[#5c6066]">
            <BilingualInline mode={mode} en="Invoice #" ar="رقم الفاتورة" />
          </dt>
          <dd className="text-end font-semibold tabular-nums text-[#121417]">
            {data.invoice_number || "—"}
          </dd>

          <dt className="font-medium text-[#5c6066]">
            <BilingualInline mode={mode} en="Issue Date" ar="تاريخ الإصدار" />
          </dt>
          <dd className="text-end tabular-nums text-[#121417]">
            {formatDateDisplay(data.issue_date)}
          </dd>

          {data.due_date && (
            <>
              <dt className="font-medium text-[#5c6066]">
                <BilingualInline
                  mode={mode}
                  en="Due Date"
                  ar="تاريخ الاستحقاق"
                />
              </dt>
              <dd className="text-end tabular-nums text-[#121417]">
                {formatDateDisplay(data.due_date)}
              </dd>
            </>
          )}

          <dt className="font-medium text-[#5c6066]">
            <BilingualInline mode={mode} en="Currency" ar="العملة" />
          </dt>
          <dd className="text-end font-medium text-[#121417]">
            <CurrencyBadge currency={data.currency} />
          </dd>
        </dl>
      </section>

      {/* Line Items Table */}
      <section className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="invoice-table-head bg-[#14171a] text-white [print-color-adjust:exact]">
              <th className="w-8 px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                #
              </th>
              <th className="px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                <ColHeader mode={mode} en="Description" ar="الوصف" />
              </th>
              <th className="px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                <ColHeader mode={mode} en={qtyLabels.en} ar={qtyLabels.ar} />
              </th>
              <th className="px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                <ColHeader
                  mode={mode}
                  en={qtyLabels.rateEn}
                  ar={qtyLabels.rateAr}
                />
              </th>
              {data.discount_total > 0 && (
                <th className="px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                  <ColHeader mode={mode} en="Discount" ar="الخصم" />
                </th>
              )}
              {isVatInvoice && (
                <th className="px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                  <ColHeader mode={mode} en="VAT" ar="الضريبة" />
                </th>
              )}
              <th className="px-2 py-2.5 text-center align-middle text-[10px] font-semibold uppercase tracking-wider">
                <ColHeader mode={mode} en="Total" ar="الإجمالي" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.08]">
            {data.items.map((item, idx) => (
              <tr key={idx}>
                <td className="px-2 py-2.5 text-center align-top text-[#878b92]">
                  {idx + 1}
                </td>
                <td className="px-2 py-2.5 align-top">
                  {showEn && item.description_en && (
                    <div className="font-semibold text-[#121417]">
                      {item.description_en}
                    </div>
                  )}
                  {showAr && item.description_ar && (
                    <div dir="rtl" className="text-[#5c6066]">
                      {item.description_ar}
                    </div>
                  )}
                  {((showEn && !item.description_en && !showAr) ||
                    (isRtl && !item.description_ar)) && (
                    <span className="text-[#878b92]">—</span>
                  )}
                </td>
                <td className="px-2 py-2.5 text-end align-top tabular-nums">
                  {item.quantity}
                </td>
                <td className="px-2 py-2.5 text-end align-top tabular-nums">
                  {item.unit_price.toFixed(2)}
                </td>
                {data.discount_total > 0 && (
                  <td className="px-2 py-2.5 text-end align-top tabular-nums">
                    {item.discount.toFixed(2)}
                  </td>
                )}
                {isVatInvoice && (
                  <td className="px-2 py-2.5 text-end align-top tabular-nums">
                    {item.vat_amount.toFixed(2)}
                    <span className="block text-[9.5px] text-[#878b92]">
                      ({item.vat_rate}%)
                    </span>
                  </td>
                )}
                <td className="px-2 py-2.5 text-end align-top font-bold tabular-nums text-[#121417]">
                  {item.line_total.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Totals & ZATCA QR */}
      <section
        className={`mt-5 flex flex-wrap items-end gap-6 ${
          qrDataUrl ? "justify-between" : "justify-end"
        }`}
      >
        {qrDataUrl && (
          <div className="shrink-0 rounded-md border border-black/15 bg-white p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt="ZATCA Phase 1 QR Code"
              className="size-[108px]"
            />
          </div>
        )}

        <dl className="w-full max-w-[300px] space-y-1.5 text-[11.5px]">
          <div className="flex justify-between">
            <dt className="text-[#5c6066]">
              <BilingualInline mode={mode} en="Subtotal" ar="المجموع الفرعي" />
            </dt>
            <dd className="font-semibold tabular-nums text-[#121417]">
              <MoneyAmount amount={data.subtotal} currency={data.currency} />
            </dd>
          </div>
          {data.discount_total > 0 && (
            <div className="flex justify-between">
              <dt className="text-[#5c6066]">
                <BilingualInline mode={mode} en="Discount" ar="الخصم" />
              </dt>
              <dd className="font-semibold tabular-nums text-[#121417]">
                <MoneyAmount
                  amount={data.discount_total}
                  currency={data.currency}
                  negative
                />
              </dd>
            </div>
          )}
          {isVatInvoice && (
            <div className="flex justify-between">
              <dt className="text-[#5c6066]">
                <BilingualInline mode={mode} en="Total VAT" ar="إجمالي الضريبة" />
              </dt>
              <dd className="font-semibold tabular-nums text-[#121417]">
                <MoneyAmount amount={data.vat_total} currency={data.currency} />
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t-[1.5px] border-[#121417] pt-2 text-[13.5px] font-bold text-[#121417]">
            <dt>
              <BilingualInline
                mode={mode}
                en="Grand Total"
                ar="الإجمالي المستحق"
              />
            </dt>
            <dd className="tabular-nums">
              <MoneyAmount amount={data.grand_total} currency={data.currency} />
            </dd>
          </div>
          {data.status === "partially_paid" && amountPaid > 0 && (
            <>
              <div className="flex justify-between pt-1 text-[11px] text-[#5c6066]">
                <dt>
                  <BilingualInline
                    mode={mode}
                    en="Amount Paid"
                    ar="المبلغ المدفوع"
                  />
                </dt>
                <dd className="font-semibold tabular-nums">
                  <MoneyAmount amount={amountPaid} currency={data.currency} />
                </dd>
              </div>
              <div className="flex justify-between text-[11px] font-semibold text-[#121417]">
                <dt>
                  <BilingualInline
                    mode={mode}
                    en="Balance Due"
                    ar="المبلغ المتبقي"
                  />
                </dt>
                <dd className="tabular-nums">
                  <MoneyAmount amount={balanceDue} currency={data.currency} />
                </dd>
              </div>
            </>
          )}
        </dl>
      </section>

      {/* Footer */}
      {(data.seller_bank_details ||
        data.payment_terms ||
        data.notes_en ||
        data.notes_ar ||
        data.seller_stamp_path) && (
        <footer className="mt-7 flex flex-wrap items-end justify-between gap-6 border-t border-black/10 pt-4 text-[10.5px] text-[#5c6066]">
          <div className="min-w-0 flex-1 space-y-1.5">
            {data.seller_bank_details && (
              <div>
                <p className="font-semibold text-[#121417]">
                  <BilingualInline
                    mode={mode}
                    en="Bank Details"
                    ar="البيانات البنكية"
                  />
                </p>
                <p>{data.seller_bank_details}</p>
              </div>
            )}
            {data.payment_terms && (
              <p>
                <span className="font-semibold text-[#121417]">
                  <BilingualInline
                    mode={mode}
                    en="Payment Terms"
                    ar="شروط الدفع"
                  />
                  :
                </span>{" "}
                {data.payment_terms}
              </p>
            )}
            {showEn && data.notes_en && (
              <p className="whitespace-pre-line">{data.notes_en}</p>
            )}
            {showAr && data.notes_ar && (
              <p dir="rtl" className="whitespace-pre-line">
                {data.notes_ar}
              </p>
            )}
          </div>

          {data.seller_stamp_path && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/assets/${data.seller_stamp_path}`}
              alt="Company stamp"
              className="max-h-[72px] max-w-[128px] object-contain opacity-90"
            />
          )}
        </footer>
      )}

      {showBottomSpacer && (
        <div
          aria-hidden="true"
          className="no-print mt-4 flex items-start justify-between overflow-hidden border-t border-dashed border-black/20 pt-1.5 text-[10px] text-[#878b92]"
          style={{ height: `${marginsMm.bottom}mm` }}
        >
          <span>Letterhead bottom space (empty on print/PDF)</span>
          <span>{marginsMm.bottom} mm</span>
        </div>
      )}
    </article>
  );
}
