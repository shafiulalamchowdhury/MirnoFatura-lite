import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "invoicing-pdf-test-"));
process.env.INVOICING_DATA_DIR = tempDir;

describe("Bilingual A4 PDF generation", async () => {
  const { createProfile, updateProfileAsset } = await import(
    "../src/lib/db/profiles"
  );
  const { saveAssetFile } = await import("../src/lib/storage");
  const { createInvoice } = await import("../src/lib/db/invoices");
  const { renderInvoiceHtml } = await import(
    "../src/lib/pdf/render-invoice-html"
  );
  const { htmlToPdfBuffer } = await import("../src/lib/pdf/chromium");
  const { profileInputSchema, invoiceInputSchema } = await import(
    "../src/lib/validation"
  );

  after(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("renders a valid bilingual PDF with embedded fonts and ZATCA QR", async () => {
    const profile = createProfile(
      profileInputSchema.parse({
        name_en: "Acme KSA",
        name_ar: "أكمي السعودية",
        vat_number: "300000000000003",
        cr_number: "1010123456",
      })
    );

    const detail = createInvoice(
      invoiceInputSchema.parse({
        profile_id: profile.id,
        invoice_number: "INV-0001",
        invoice_type: "standard",
        status: "partially_paid",
        amount_paid: 500,
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: true,
        buyer_name_en: "Client Corp",
        buyer_name_ar: "شركة العميل",
        items: [
          {
            description_en: "Implementation",
            description_ar: "تنفيذ المشروع",
            quantity: 1,
            unit_price: 1000,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    );

    const html = await renderInvoiceHtml(detail);
    assert.ok(html.includes("@font-face"), "Expected embedded local font CSS");
    assert.ok(html.includes("Balance Due"), "Expected balance due row");
    assert.ok(!html.includes("Total in Words"));
    assert.ok(html.includes('class="sar-symbol"'));
    assert.ok(html.includes('viewBox="0 0 1124.14 1256.39"'));
    assert.ok(!html.includes("SAR 1,150.00"));
    assert.ok(
      html.indexOf('class="qr-box"') > html.indexOf('class="totals-wrap"'),
      "Expected ZATCA QR to appear inside totals-wrap rather than header"
    );

    const pdf = await htmlToPdfBuffer(html);
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
    assert.ok(pdf.byteLength > 10000);
  });

  it("renders a headless letterhead invoice omitting seller branding with custom @page margins", async () => {
    const profile = createProfile(
      profileInputSchema.parse({
        name_en: "Hidden Seller Header Co",
        name_ar: "شركة مخفية",
        vat_number: "300000000000003",
        cr_number: "1010999888",
        address_en: "123 Hidden Street",
      })
    );

    const detail = createInvoice(
      invoiceInputSchema.parse({
        profile_id: profile.id,
        invoice_number: "HL-0001",
        invoice_type: "standard",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: true,
        is_headless: true,
        headless_top_mm: 45,
        headless_bottom_mm: 20,
        buyer_name_en: "Letterhead Client",
        items: [
          {
            description_en: "Consultation",
            quantity: 1,
            unit_price: 400,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    );

    const html = await renderInvoiceHtml(detail);
    assert.ok(html.includes("margin: 45mm 14mm 20mm 14mm;"));
    assert.ok(html.includes("header-headless"));
    assert.ok(!html.includes("Hidden Seller Header Co"));
    assert.ok(!html.includes("123 Hidden Street"));
    assert.ok(html.includes("Tax Invoice"));
    assert.ok(html.includes("ZATCA Phase 1 QR"));

    const pdf = await htmlToPdfBuffer(html);
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
  });

  it("hides seller company text name in HTML/PDF when a logo is configured", async () => {
    const profile = createProfile(
      profileInputSchema.parse({
        name_en: "Logo Only Company LLC",
        name_ar: "شركة بالشعار فقط",
        vat_number: "300000000000003",
        cr_number: "1010555666",
      })
    );
    const logoPath = saveAssetFile(
      "logos",
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      "image/png"
    );
    updateProfileAsset(profile.id, "logos", logoPath);

    const detail = createInvoice(
      invoiceInputSchema.parse({
        profile_id: profile.id,
        invoice_number: "LOGO-0001",
        invoice_type: "standard",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: true,
        buyer_name_en: "Logo Test Buyer",
        items: [
          {
            description_en: "Design",
            quantity: 1,
            unit_price: 250,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    );

    const html = await renderInvoiceHtml(detail);
    assert.ok(html.includes('class="seller-logo"'));
    assert.ok(!html.includes('class="seller-name-en"'));
    assert.ok(!html.includes('class="seller-name-ar"'));
    assert.ok(html.includes("1010555666"));
    assert.ok(html.includes("text-align: center;"));
    assert.ok(html.includes("background: #14171a;"));
    assert.ok(html.includes("Units"));
  });

  it("renders selected column labels such as Hours and Rate when configured", async () => {
    const profile = createProfile(
      profileInputSchema.parse({
        name_en: "Consulting Studio",
        name_ar: "استوديو استشارات",
      })
    );
    const detail = createInvoice(
      invoiceInputSchema.parse({
        profile_id: profile.id,
        invoice_number: "HRS-0001",
        invoice_type: "non_vat",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: false,
        quantity_label: "hours",
        buyer_name_en: "Advisory Client",
        items: [
          {
            description_en: "Advisory Retainer",
            description_ar: "استشارات تقنية",
            quantity: 12,
            unit_price: 500,
            discount: 0,
            vat_rate: 0,
          },
        ],
      })
    );

    const html = await renderInvoiceHtml(detail);
    assert.ok(html.includes("Hours"));
    assert.ok(html.includes("الساعات"));
    assert.ok(html.includes("Rate"));
    assert.ok(html.includes("السعر"));

    const usdDetail = createInvoice(
      invoiceInputSchema.parse({
        profile_id: profile.id,
        invoice_number: "USD-0009",
        invoice_type: "non_vat",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "USD",
        language_mode: "en",
        zatca_qr_enabled: false,
        buyer_name_en: "US Client",
        items: [
          {
            description_en: "Advisory",
            quantity: 1,
            unit_price: 500,
            discount: 0,
            vat_rate: 0,
          },
        ],
      })
    );
    const usdHtml = await renderInvoiceHtml(usdDetail);
    assert.ok(usdHtml.includes("USD 500.00"));
    assert.ok(!usdHtml.includes('<svg class="sar-symbol"'));
  });
});
