import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import type { InvoiceDetail } from "@/lib/db/invoices";
import type { InvoiceType, LanguageMode } from "@/lib/db/schema";
import { getMimeTypeForPath, resolveAssetFilePath } from "@/lib/storage";
import {
  getQuantityColumnLabels,
  resolveInvoicePageMarginsMm,
} from "@/lib/invoice-math";
import { renderCurrencyLabelHtml, renderMoneyHtml } from "@/lib/currency";

const TITLES: Record<InvoiceType, { en: string; ar: string }> = {
  standard: { en: "Tax Invoice", ar: "فاتورة ضريبية" },
  simplified: { en: "Simplified Tax Invoice", ar: "فاتورة ضريبية مبسطة" },
  non_vat: { en: "Invoice", ar: "فاتورة" },
  quotation: { en: "Quotation", ar: "عرض سعر" },
};

let cachedFontCss: string | null = null;

function getEmbeddedFontCss(): string {
  if (cachedFontCss !== null) return cachedFontCss;

  const fontFiles: Array<{
    family: string;
    weight: number;
    relPath: string;
    unicodeRange?: string;
  }> = [
    {
      family: "Inter",
      weight: 400,
      relPath: "node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2",
    },
    {
      family: "Inter",
      weight: 500,
      relPath: "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2",
    },
    {
      family: "Inter",
      weight: 600,
      relPath: "node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2",
    },
    {
      family: "Inter",
      weight: 700,
      relPath: "node_modules/@fontsource/inter/files/inter-latin-700-normal.woff2",
    },
    {
      family: "Noto Sans Arabic",
      weight: 400,
      relPath:
        "node_modules/@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-400-normal.woff2",
      unicodeRange:
        "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FEFC",
    },
    {
      family: "Noto Sans Arabic",
      weight: 600,
      relPath:
        "node_modules/@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-600-normal.woff2",
      unicodeRange:
        "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FEFC",
    },
    {
      family: "Noto Sans Arabic",
      weight: 700,
      relPath:
        "node_modules/@fontsource/noto-sans-arabic/files/noto-sans-arabic-arabic-700-normal.woff2",
      unicodeRange:
        "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FEFC",
    },
  ];

  const blocks: string[] = [];
  for (const font of fontFiles) {
    const abs = path.join(/*turbopackIgnore: true*/ process.cwd(), font.relPath);
    if (fs.existsSync(/*turbopackIgnore: true*/ abs)) {
      const b64 = fs.readFileSync(abs).toString("base64");
      blocks.push(`
        @font-face {
          font-family: "${font.family}";
          font-style: normal;
          font-weight: ${font.weight};
          font-display: swap;
          src: url("data:font/woff2;base64,${b64}") format("woff2");
          ${font.unicodeRange ? `unicode-range: ${font.unicodeRange};` : ""}
        }
      `);
    }
  }

  cachedFontCss = blocks.join("\n");
  return cachedFontCss;
}

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBilingualInline(mode: LanguageMode, en: string, ar: string): string {
  if (mode === "en") return `<span>${en}</span>`;
  if (mode === "ar") return `<span dir="rtl">${ar}</span>`;
  return `<span class="bi-inline"><span>${en}</span><span class="ar-sub" dir="rtl">${ar}</span></span>`;
}

function renderColHeader(mode: LanguageMode, en: string, ar: string): string {
  if (mode === "en") return en;
  if (mode === "ar") return ar;
  return `<div>${en}</div><div class="th-ar" dir="rtl">${ar}</div>`;
}

function assetToDataUri(relativePath: string | null | undefined): string | null {
  if (!relativePath) return null;
  const fullPath = resolveAssetFilePath(relativePath);
  if (!fullPath) return null;
  const mime = getMimeTypeForPath(fullPath);
  const base64 = fs.readFileSync(fullPath).toString("base64");
  return `data:${mime};base64,${base64}`;
}

export async function renderInvoiceHtml(detail: InvoiceDetail): Promise<string> {
  const { invoice, items } = detail;
  const mode = invoice.language_mode;
  const isRtl = mode === "ar";
  const showEn = mode === "en" || mode === "bilingual";
  const showAr = mode === "ar" || mode === "bilingual";
  const isVatInvoice =
    invoice.invoice_type === "standard" ||
    invoice.invoice_type === "simplified";
  const showDiscountCol = invoice.discount_total > 0;
  const isHeadless = invoice.is_headless === 1;
  const marginsMm = resolveInvoicePageMarginsMm(
    isHeadless,
    invoice.headless_top_mm,
    invoice.headless_bottom_mm
  );

  const logoDataUri = isHeadless
    ? null
    : assetToDataUri(invoice.seller_logo_path);
  const stampDataUri = assetToDataUri(invoice.seller_stamp_path);

  let qrDataUri: string | null = null;
  if (invoice.zatca_qr_enabled === 1 && invoice.zatca_qr_tlv) {
    qrDataUri = await QRCode.toDataURL(invoice.zatca_qr_tlv, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 260,
      color: { dark: "#121417", light: "#ffffff" },
    });
  }

  const titleObj = TITLES[invoice.invoice_type] ?? TITLES.standard;
  const qtyLabels = getQuantityColumnLabels(invoice.quantity_label);
  const fontCss = getEmbeddedFontCss();

  const itemRowsHtml = items
    .map((item, idx) => {
      const descParts: string[] = [];
      if (showEn && item.description_en) {
        descParts.push(
          `<div class="item-desc-en">${escapeHtml(item.description_en)}</div>`
        );
      }
      if (showAr && item.description_ar) {
        descParts.push(
          `<div class="item-desc-ar" dir="rtl">${escapeHtml(item.description_ar)}</div>`
        );
      }

      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td class="col-desc">${descParts.join("") || "—"}</td>
          <td class="num">${item.quantity}</td>
          <td class="num">${item.unit_price.toFixed(2)}</td>
          ${showDiscountCol ? `<td class="num">${item.discount.toFixed(2)}</td>` : ""}
          ${
            isVatInvoice
              ? `<td class="num">${item.vat_amount.toFixed(2)}<div class="sub-rate">(${item.vat_rate}%)</div></td>`
              : ""
          }
          <td class="num total-cell">${item.line_total.toFixed(2)}</td>
        </tr>
      `;
    })
    .join("");

  const balanceDue = Math.max(0, invoice.grand_total - invoice.amount_paid);

  return `<!DOCTYPE html>
<html lang="${isRtl ? "ar" : "en"}" dir="${isRtl ? "rtl" : "ltr"}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(invoice.invoice_number)}</title>
  <style>
    ${fontCss}

    @page {
      size: A4;
      margin: ${marginsMm.top}mm ${marginsMm.sides}mm ${marginsMm.bottom}mm ${marginsMm.sides}mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family:
        "Inter",
        "Noto Sans Arabic",
        -apple-system,
        BlinkMacSystemFont,
        "Segoe UI",
        "Tahoma",
        Arial,
        sans-serif;
      font-size: 11.5px;
      line-height: 1.5;
      color: #121417;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .tnum {
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum" 1;
    }

    .money-val {
      display: inline-block;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum" 1;
    }

    .sar-symbol {
      display: inline-block;
      width: 0.895em;
      height: 1em;
      vertical-align: -0.12em;
      margin-inline-end: 0.28em;
    }

    .meta-v .sar-symbol {
      margin-inline-end: 0;
    }

    .ar-sub {
      font-weight: 500;
      color: #5c6066;
    }

    .bi-inline {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 6px;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      padding-bottom: 18px;
      border-bottom: 1.5px solid #121417;
    }

    .header-headless {
      align-items: flex-end;
      padding-bottom: 14px;
    }

    .title-block-headless {
      text-align: start;
      min-width: 0;
    }

    .seller-block {
      flex: 1;
      min-width: 0;
    }

    .seller-logo {
      max-height: 58px;
      max-width: 180px;
      object-fit: contain;
      margin-bottom: 10px;
      display: block;
    }

    .seller-name-en {
      font-size: 17px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #121417;
    }

    .seller-name-ar {
      font-size: 15px;
      font-weight: 700;
      color: #2b2f36;
      margin-top: 2px;
    }

    .seller-meta {
      margin-top: 6px;
      font-size: 10.5px;
      color: #5c6066;
    }

    .seller-meta p {
      margin-top: 2px;
    }

    .title-qr-block {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      text-align: end;
      gap: 10px;
      flex-shrink: 0;
    }

    .doc-title-en {
      font-size: 19px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #121417;
    }

    .doc-title-ar {
      font-size: 17px;
      font-weight: 700;
      color: #121417;
      margin-top: 2px;
    }

    .qr-box {
      border: 1px solid rgba(18, 20, 23, 0.14);
      border-radius: 6px;
      padding: 5px;
      background: #ffffff;
      flex-shrink: 0;
    }

    .qr-box img {
      width: 108px;
      height: 108px;
      display: block;
    }

    .info-grid {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 16px;
      margin-top: 18px;
    }

    .box {
      border: 1px solid rgba(18, 20, 23, 0.1);
      border-radius: 6px;
      padding: 12px 14px;
    }

    .box-muted {
      background: #f7f6f2;
    }

    .box-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64686e;
      margin-bottom: 6px;
    }

    .buyer-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #121417;
    }

    .buyer-name-ar {
      font-size: 12.5px;
      font-weight: 700;
      color: #2b2f36;
      margin-top: 2px;
    }

    .buyer-detail {
      font-size: 10.5px;
      color: #5c6066;
      margin-top: 3px;
    }

    .meta-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }

    .meta-table td {
      padding: 3.5px 0;
      vertical-align: top;
    }

    .meta-table td.meta-k {
      color: #5c6066;
      font-weight: 500;
    }

    .meta-table td.meta-v {
      text-align: end;
      font-weight: 600;
      color: #121417;
    }

    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
      font-size: 11px;
    }

    .items-table thead tr {
      background: #14171a;
      color: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .items-table th {
      padding: 9px 8px;
      font-weight: 600;
      text-align: center;
      color: #ffffff;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      vertical-align: middle;
    }

    .th-ar {
      font-size: 10px;
      font-weight: 500;
      color: rgba(255, 255, 255, 0.74);
      text-transform: none;
      letter-spacing: 0;
      margin-top: 2px;
    }

    .items-table th.num,
    .items-table td.num {
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum" 1;
    }

    .items-table td.num {
      text-align: end;
    }

    .items-table td {
      padding: 9px 8px;
      border-bottom: 1px solid rgba(18, 20, 23, 0.08);
      vertical-align: top;
    }

    .items-table tbody tr {
      break-inside: avoid;
    }

    .items-table th.col-num {
      width: 32px;
    }

    .items-table td.col-num {
      width: 32px;
      color: #878b92;
      text-align: center;
    }

    .item-desc-en {
      font-weight: 600;
      color: #121417;
    }

    .item-desc-ar {
      color: #5c6066;
      margin-top: 2px;
    }

    .sub-rate {
      font-size: 9.5px;
      color: #878b92;
    }

    .total-cell {
      font-weight: 700;
      color: #121417;
    }

    .totals-wrap {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      margin-top: 18px;
      break-inside: avoid;
    }

    .totals-wrap-end {
      justify-content: flex-end;
    }

    .totals-table {
      width: 300px;
      border-collapse: collapse;
      font-size: 11.5px;
    }

    .totals-table td {
      padding: 4.5px 0;
    }

    .totals-table td.t-label {
      color: #5c6066;
    }

    .totals-table td.t-val {
      text-align: end;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum" 1;
      color: #121417;
    }

    .totals-table tr.grand-row td {
      padding-top: 9px;
      border-top: 1.5px solid #121417;
      font-size: 13.5px;
      font-weight: 700;
      color: #121417;
    }

    .totals-table tr.paid-row td {
      padding-top: 5px;
      font-size: 11px;
      color: #5c6066;
    }

    .footer {
      margin-top: 26px;
      padding-top: 14px;
      border-top: 1px solid rgba(18, 20, 23, 0.12);
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      font-size: 10.5px;
      color: #5c6066;
      break-inside: avoid;
    }

    .footer-text {
      flex: 1;
      min-width: 0;
    }

    .footer-text p {
      margin-top: 4px;
      white-space: pre-line;
    }

    .footer-heading {
      font-weight: 600;
      color: #121417;
    }

    .stamp-img {
      max-height: 74px;
      max-width: 128px;
      object-fit: contain;
      flex-shrink: 0;
    }
  </style>
</head>
<body>
  ${
    isHeadless
      ? `<header class="header header-headless">
          <div class="title-block-headless">
            ${showEn ? `<div class="doc-title-en">${titleObj.en}</div>` : ""}
            ${showAr ? `<div class="doc-title-ar" dir="rtl">${titleObj.ar}</div>` : ""}
          </div>
        </header>`
      : `<header class="header">
          <div class="seller-block">
            ${
              logoDataUri
                ? `<img class="seller-logo" src="${logoDataUri}" alt="${escapeHtml(invoice.seller_name_en || "Logo")}" />`
                : `<div>
                    ${showEn ? `<div class="seller-name-en">${escapeHtml(invoice.seller_name_en)}</div>` : ""}
                    ${showAr && invoice.seller_name_ar ? `<div class="seller-name-ar" dir="rtl">${escapeHtml(invoice.seller_name_ar)}</div>` : ""}
                  </div>`
            }
            <div class="seller-meta">
              ${showEn && invoice.seller_address_en ? `<p>${escapeHtml(invoice.seller_address_en)}</p>` : ""}
              ${showAr && invoice.seller_address_ar ? `<p dir="rtl">${escapeHtml(invoice.seller_address_ar)}</p>` : ""}
              ${invoice.seller_cr_number ? `<p>${renderBilingualInline(mode, "CR", "السجل التجاري")}: <span class="tnum">${escapeHtml(invoice.seller_cr_number)}</span></p>` : ""}
              ${invoice.seller_vat_number ? `<p>${renderBilingualInline(mode, "VAT No.", "الرقم الضريبي")}: <span class="tnum">${escapeHtml(invoice.seller_vat_number)}</span></p>` : ""}
            </div>
          </div>

          <div class="title-qr-block">
            <div>
              ${showEn ? `<div class="doc-title-en">${titleObj.en}</div>` : ""}
              ${showAr ? `<div class="doc-title-ar" dir="rtl">${titleObj.ar}</div>` : ""}
            </div>
          </div>
        </header>`
  }

  <section class="info-grid">
    <div class="box box-muted">
      <div class="box-header">
        ${showEn ? `<span>Bill To</span>` : ""}
        ${showAr ? `<span dir="rtl">فاتورة إلى</span>` : ""}
      </div>
      ${showEn ? `<div class="buyer-name">${escapeHtml(invoice.buyer_name_en)}</div>` : ""}
      ${showAr && invoice.buyer_name_ar ? `<div class="buyer-name-ar" dir="rtl">${escapeHtml(invoice.buyer_name_ar)}</div>` : ""}
      ${showEn && invoice.buyer_address_en ? `<div class="buyer-detail">${escapeHtml(invoice.buyer_address_en)}</div>` : ""}
      ${showAr && invoice.buyer_address_ar ? `<div class="buyer-detail" dir="rtl">${escapeHtml(invoice.buyer_address_ar)}</div>` : ""}
      ${invoice.buyer_cr_number ? `<div class="buyer-detail">${renderBilingualInline(mode, "CR", "السجل التجاري")}: <span class="tnum">${escapeHtml(invoice.buyer_cr_number)}</span></div>` : ""}
      ${invoice.buyer_vat_number ? `<div class="buyer-detail">${renderBilingualInline(mode, "VAT No.", "الرقم الضريبي")}: <span class="tnum">${escapeHtml(invoice.buyer_vat_number)}</span></div>` : ""}
      ${
        invoice.buyer_email || invoice.buyer_phone
          ? `<div class="buyer-detail">${escapeHtml([invoice.buyer_email, invoice.buyer_phone].filter(Boolean).join(" • "))}</div>`
          : ""
      }
    </div>

    <div class="box">
      <table class="meta-table">
        <tr>
          <td class="meta-k">${renderBilingualInline(mode, "Invoice #", "رقم الفاتورة")}</td>
          <td class="meta-v tnum">${escapeHtml(invoice.invoice_number)}</td>
        </tr>
        <tr>
          <td class="meta-k">${renderBilingualInline(mode, "Issue Date", "تاريخ الإصدار")}</td>
          <td class="meta-v tnum">${escapeHtml(invoice.issue_date.slice(0, 10))}</td>
        </tr>
        ${
          invoice.due_date
            ? `<tr>
                <td class="meta-k">${renderBilingualInline(mode, "Due Date", "تاريخ الاستحقاق")}</td>
                <td class="meta-v tnum">${escapeHtml(invoice.due_date.slice(0, 10))}</td>
              </tr>`
            : ""
        }
        <tr>
          <td class="meta-k">${renderBilingualInline(mode, "Currency", "العملة")}</td>
          <td class="meta-v">${renderCurrencyLabelHtml(invoice.currency)}</td>
        </tr>
      </table>
    </div>
  </section>

  <table class="items-table">
    <thead>
      <tr>
        <th class="col-num">#</th>
        <th>${renderColHeader(mode, "Description", "الوصف")}</th>
        <th class="num">${renderColHeader(mode, qtyLabels.en, qtyLabels.ar)}</th>
        <th class="num">${renderColHeader(mode, qtyLabels.rateEn, qtyLabels.rateAr)}</th>
        ${showDiscountCol ? `<th class="num">${renderColHeader(mode, "Discount", "الخصم")}</th>` : ""}
        ${isVatInvoice ? `<th class="num">${renderColHeader(mode, "VAT", "الضريبة")}</th>` : ""}
        <th class="num">${renderColHeader(mode, "Total", "الإجمالي")}</th>
      </tr>
    </thead>
    <tbody>
      ${itemRowsHtml}
    </tbody>
  </table>

  <section class="totals-wrap${qrDataUri ? "" : " totals-wrap-end"}">
    ${qrDataUri ? `<div class="qr-box"><img src="${qrDataUri}" alt="ZATCA Phase 1 QR" /></div>` : ""}
    <table class="totals-table">
      <tr>
        <td class="t-label">${renderBilingualInline(mode, "Subtotal", "المجموع الفرعي")}</td>
        <td class="t-val">${renderMoneyHtml(invoice.subtotal, invoice.currency)}</td>
      </tr>
      ${
        invoice.discount_total > 0
          ? `<tr>
              <td class="t-label">${renderBilingualInline(mode, "Discount", "الخصم")}</td>
              <td class="t-val">${renderMoneyHtml(invoice.discount_total, invoice.currency, true)}</td>
            </tr>`
          : ""
      }
      ${
        isVatInvoice
          ? `<tr>
              <td class="t-label">${renderBilingualInline(mode, "Total VAT", "إجمالي الضريبة")}</td>
              <td class="t-val">${renderMoneyHtml(invoice.vat_total, invoice.currency)}</td>
            </tr>`
          : ""
      }
      <tr class="grand-row">
        <td>${renderBilingualInline(mode, "Grand Total", "الإجمالي المستحق")}</td>
        <td class="t-val">${renderMoneyHtml(invoice.grand_total, invoice.currency)}</td>
      </tr>
      ${
        invoice.status === "partially_paid" && invoice.amount_paid > 0
          ? `<tr class="paid-row">
              <td class="t-label">${renderBilingualInline(mode, "Amount Paid", "المبلغ المدفوع")}</td>
              <td class="t-val">${renderMoneyHtml(invoice.amount_paid, invoice.currency)}</td>
            </tr>
            <tr class="paid-row">
              <td class="t-label"><strong>${renderBilingualInline(mode, "Balance Due", "المبلغ المتبقي")}</strong></td>
              <td class="t-val">${renderMoneyHtml(balanceDue, invoice.currency)}</td>
            </tr>`
          : ""
      }
    </table>
  </section>

  ${
    invoice.seller_bank_details ||
    invoice.payment_terms ||
    invoice.notes_en ||
    invoice.notes_ar ||
    stampDataUri
      ? `<footer class="footer">
          <div class="footer-text">
            ${
              invoice.seller_bank_details
                ? `<div class="footer-heading">${renderBilingualInline(mode, "Bank Details", "البيانات البنكية")}</div>
                   <p>${escapeHtml(invoice.seller_bank_details)}</p>`
                : ""
            }
            ${
              invoice.payment_terms
                ? `<p><span class="footer-heading">${renderBilingualInline(mode, "Payment Terms", "شروط الدفع")}:</span> ${escapeHtml(invoice.payment_terms)}</p>`
                : ""
            }
            ${showEn && invoice.notes_en ? `<p>${escapeHtml(invoice.notes_en)}</p>` : ""}
            ${showAr && invoice.notes_ar ? `<p dir="rtl">${escapeHtml(invoice.notes_ar)}</p>` : ""}
          </div>
          ${stampDataUri ? `<img class="stamp-img" src="${stampDataUri}" alt="Stamp" />` : ""}
        </footer>`
      : ""
  }
</body>
</html>`;
}
