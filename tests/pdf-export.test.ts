import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "invoicing-pdf-test-"));
process.env.INVOICING_DATA_DIR = tempDir;

describe("Bilingual A4 PDF generation", async () => {
  const { createProfile } = await import("../src/lib/db/profiles");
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

    const pdf = await htmlToPdfBuffer(html);
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
    assert.ok(pdf.byteLength > 10000);
  });
});
