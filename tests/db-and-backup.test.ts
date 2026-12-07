import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "invoicing-test-"));
process.env.INVOICING_DATA_DIR = tempDir;

describe("Profiles, Clients, Invoices, Multi-currency & Backup", async () => {
  const {
    createProfile,
    listProfiles,
    setDefaultProfile,
    setProfileArchived,
    updateProfileAsset,
    deleteProfile,
  } = await import("../src/lib/db/profiles");
  const { createClient, listClients, updateClient, deleteClient } = await import(
    "../src/lib/db/clients"
  );
  const {
    createInvoice,
    duplicateInvoice,
    getDashboardFinancialStats,
    getInvoiceById,
    listInvoices,
    updateInvoice,
    updateInvoiceStatus,
    deleteInvoice,
  } = await import("../src/lib/db/invoices");
  const { createBackupBundle, restoreBackupBundle } = await import(
    "../src/lib/backup"
  );
  const { saveAssetFile, resolveAssetFilePath } = await import(
    "../src/lib/storage"
  );
  const {
    profileInputSchema,
    clientInputSchema,
    invoiceInputSchema,
  } = await import("../src/lib/validation");

  before(() => {
    fs.mkdirSync(tempDir, { recursive: true });
  });

  after(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("runs full multi-profile, multi-currency, Arabic-only, status, and backup workflows", () => {
    const sarProfile = createProfile(
      profileInputSchema.parse({
        name_en: "Riyadh Tech LLC",
        name_ar: "شركة تقنية الرياض",
        vat_number: "300000000000003",
        currency: "SAR",
        invoice_prefix: "RYD",
        next_invoice_number: 1,
        website: "https://riyadhtech.example",
      })
    );
    const usdProfile = createProfile(
      profileInputSchema.parse({
        name_en: "Global Consulting",
        currency: "USD",
        invoice_prefix: "USD",
        next_invoice_number: 1,
      })
    );

    assert.equal(sarProfile.is_default, 1);
    assert.equal(usdProfile.is_default, 0);
    setDefaultProfile(usdProfile.id);
    assert.equal(listProfiles()[0].id, usdProfile.id);

    const logoRel = saveAssetFile(
      "logos",
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      "image/png"
    );
    updateProfileAsset(sarProfile.id, "logos", logoRel);

    const client = createClient(
      clientInputSchema.parse({
        name_en: "Horizon Logistics",
        name_ar: "الأفق للخدمات",
        profile_id: sarProfile.id,
        postal_code: "12345",
        country: "Saudi Arabia",
      })
    );
    assert.equal(listClients({ search: "Horizon" }).length, 1);
    updateClient(
      client.id,
      clientInputSchema.parse({
        name_en: "Horizon Logistics Updated",
        postal_code: "54321",
      })
    );

    // Create SAR invoice and USD invoice
    const sarInv = createInvoice(
      invoiceInputSchema.parse({
        profile_id: sarProfile.id,
        client_id: client.id,
        invoice_number: "RYD-0001",
        invoice_type: "standard",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: true,
        buyer_name_en: "Horizon Logistics",
        items: [
          {
            description_en: "Consulting",
            quantity: 1,
            unit_price: 1000,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    );
    const usdInv = createInvoice(
      invoiceInputSchema.parse({
        profile_id: usdProfile.id,
        invoice_number: "USD-0001",
        invoice_type: "non_vat",
        status: "paid",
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

    // Multi-currency stats must NOT add SAR + USD together
    const multiStats = getDashboardFinancialStats();
    assert.equal(multiStats.length, 2);
    const sarSummary = multiStats.find((s) => s.currency === "SAR")!;
    const usdSummary = multiStats.find((s) => s.currency === "USD")!;
    assert.equal(sarSummary.totalUnpaid, 1150);
    assert.equal(usdSummary.totalPaid, 500);

    // Test status transitions & amount_paid reset
    updateInvoiceStatus(sarInv.invoice.id, "paid");
    assert.equal(getInvoiceById(sarInv.invoice.id)!.invoice.amount_paid, 1150);

    updateInvoiceStatus(sarInv.invoice.id, "partially_paid", 400);
    assert.equal(getInvoiceById(sarInv.invoice.id)!.invoice.amount_paid, 400);

    updateInvoiceStatus(sarInv.invoice.id, "issued");
    assert.equal(getInvoiceById(sarInv.invoice.id)!.invoice.amount_paid, 0);

    // Arabic-only invoice should validate without buyer_name_en or description_en
    const arInv = createInvoice(
      invoiceInputSchema.parse({
        profile_id: sarProfile.id,
        invoice_number: "RYD-0002",
        invoice_type: "simplified",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "ar",
        zatca_qr_enabled: true,
        buyer_name_ar: "شركة النور",
        items: [
          {
            description_ar: "تصميم موقع",
            quantity: 1,
            unit_price: 200,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    );
    assert.equal(arInv.invoice.buyer_name_en, "شركة النور");
    assert.ok(arInv.invoice.zatca_qr_tlv);

    // Duplicate invoice
    const dup = duplicateInvoice(arInv.invoice.id)!;
    assert.equal(dup.invoice.status, "draft");
    assert.equal(dup.invoice.invoice_number, "RYD-0003");

    // Headless letterhead invoice persists, validates combined bounds, and duplicates cleanly
    const tooTall = invoiceInputSchema.safeParse({
      profile_id: sarProfile.id,
      invoice_number: "RYD-BAD",
      issue_date: "2026-11-26",
      is_headless: true,
      headless_top_mm: 130,
      headless_bottom_mm: 110,
      buyer_name_en: "Horizon Logistics",
      items: [{ description_en: "Consulting", quantity: 1, unit_price: 100, vat_rate: 15 }],
    });
    assert.equal(tooTall.success, false);

    const headlessInv = createInvoice(
      invoiceInputSchema.parse({
        profile_id: sarProfile.id,
        invoice_number: "RYD-0004",
        invoice_type: "standard",
        status: "issued",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: true,
        is_headless: true,
        headless_top_mm: 48,
        headless_bottom_mm: 20,
        quantity_label: "hours",
        buyer_name_en: "Horizon Logistics",
        items: [
          {
            description_en: "Letterhead Service",
            quantity: 1,
            unit_price: 300,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    );
    assert.equal(headlessInv.invoice.is_headless, 1);
    assert.equal(headlessInv.invoice.headless_top_mm, 48);
    assert.equal(headlessInv.invoice.headless_bottom_mm, 20);
    assert.equal(headlessInv.invoice.quantity_label, "hours");

    const headlessDup = duplicateInvoice(headlessInv.invoice.id)!;
    assert.equal(headlessDup.invoice.is_headless, 1);
    assert.equal(headlessDup.invoice.headless_top_mm, 48);
    assert.equal(headlessDup.invoice.headless_bottom_mm, 20);
    assert.equal(headlessDup.invoice.quantity_label, "hours");

    // Archive profile with invoices (delete is blocked, archive works)
    assert.equal(deleteProfile(sarProfile.id).deleted, false);
    setProfileArchived(sarProfile.id, true);
    assert.equal(listProfiles().some((p) => p.id === sarProfile.id), false);
    setProfileArchived(sarProfile.id, false);
    assert.equal(listProfiles().some((p) => p.id === sarProfile.id), true);

    // Update issued invoice keeps historical snapshot & clears paid when status changed
    const updatedSar = updateInvoice(
      sarInv.invoice.id,
      invoiceInputSchema.parse({
        profile_id: sarProfile.id,
        invoice_number: "RYD-0001",
        invoice_type: "standard",
        status: "paid",
        issue_date: "2026-11-26",
        currency: "SAR",
        language_mode: "bilingual",
        zatca_qr_enabled: true,
        buyer_name_en: "Horizon Logistics",
        items: [
          {
            description_en: "Consulting",
            quantity: 2,
            unit_price: 1000,
            discount: 0,
            vat_rate: 15,
          },
        ],
      })
    )!;
    assert.equal(updatedSar.invoice.grand_total, 2300);
    assert.equal(updatedSar.invoice.amount_paid, 2300);

    // Backup export + orphan file cleanup on restore
    const bundle = createBackupBundle();
    const orphanRel = saveAssetFile(
      "logos",
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      "image/png"
    );
    assert.ok(resolveAssetFilePath(orphanRel));

    deleteInvoice(usdInv.invoice.id);
    deleteClient(client.id);

    const restored = restoreBackupBundle(bundle);
    assert.equal(restored.restoredCounts.invoices, 6);
    assert.equal(resolveAssetFilePath(orphanRel), null);
    assert.ok(resolveAssetFilePath(logoRel));
    assert.equal(listInvoices().length, 6);
    assert.equal(getInvoiceById(headlessInv.invoice.id)!.invoice.is_headless, 1);
    assert.equal(getInvoiceById(headlessInv.invoice.id)!.invoice.headless_top_mm, 48);
    assert.equal(getInvoiceById(headlessInv.invoice.id)!.invoice.quantity_label, "hours");
  });
});
