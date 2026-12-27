import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { encodeZatcaPhase1Tlv, decodeZatcaPhase1Tlv } from "../src/lib/zatca";
import {
  calculateInvoiceTotals,
  formatInvoiceNumber,
  formatMoneyNumber,
  getLocalDateString,
  getQuantityColumnLabels,
  resolveInvoicePageMarginsMm,
  roundMoney,
} from "../src/lib/invoice-math";
import { isSaudiRiyal, renderMoneyHtml } from "../src/lib/currency";

describe("ZATCA Phase 1 TLV encoding", () => {
  it("matches the official ZATCA Phase 1 Base64 test vector", () => {
    const expected =
      "AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA==";
    const actual = encodeZatcaPhase1Tlv({
      sellerName: "Bobs Records",
      vatNumber: "310122393500003",
      timestamp: "2022-04-25T15:30:00Z",
      invoiceTotal: 1000,
      vatTotal: 150,
    });
    assert.equal(actual, expected);
  });

  it("round-trips multi-byte UTF-8 Arabic seller names", () => {
    const encoded = encodeZatcaPhase1Tlv({
      sellerName: "شركة الأفق للتجارة",
      vatNumber: "300000000000003",
      timestamp: "2026-11-26T18:00:00+03:00",
      invoiceTotal: 230.5,
      vatTotal: 30.07,
    });
    const decoded = decodeZatcaPhase1Tlv(encoded);
    assert.equal(decoded[1], "شركة الأفق للتجارة");
    assert.equal(decoded[2], "300000000000003");
    assert.equal(decoded[4], "230.50");
    assert.equal(decoded[5], "30.07");
  });

  it("rejects TLV fields exceeding 255 UTF-8 bytes", () => {
    const longArabic = "أ".repeat(130); // 260 UTF-8 bytes
    assert.throws(
      () =>
        encodeZatcaPhase1Tlv({
          sellerName: longArabic,
          vatNumber: "300000000000003",
          timestamp: "2026-11-26T18:00:00Z",
          invoiceTotal: 100,
          vatTotal: 15,
        }),
      /255 UTF-8 bytes/
    );
  });
});

describe("Invoice math & formatting", () => {
  it("calculates discounts, VAT, and grand totals accurately", () => {
    const totals = calculateInvoiceTotals([
      { quantity: 2, unit_price: 500, discount: 100, vat_rate: 15 },
      { quantity: 3, unit_price: 33.33, discount: 0, vat_rate: 15 },
    ]);
    assert.equal(totals.subtotal, 1099.99);
    assert.equal(totals.discount_total, 100);
    assert.equal(totals.vat_total, 150);
    assert.equal(totals.grand_total, 1149.99);
  });

  it("zeroes VAT on non-VAT / quotation documents", () => {
    const totals = calculateInvoiceTotals(
      [{ quantity: 2, unit_price: 500, discount: 0, vat_rate: 15 }],
      true
    );
    assert.equal(totals.vat_total, 0);
    assert.equal(totals.grand_total, 1000);
  });

  it("formats invoice numbers and local dates", () => {
    assert.equal(formatInvoiceNumber("ACME", 7), "ACME-0007");
    assert.equal(roundMoney(1.005), 1.01);
    assert.match(getLocalDateString(new Date(2026, 10, 26, 0, 30)), /^2026-11-26$/);
  });

  it("resolves @page margins for standard vs headless letterhead sheets", () => {
    assert.deepEqual(resolveInvoicePageMarginsMm(false, 50, 25), {
      top: 14,
      bottom: 14,
      sides: 14,
    });
    assert.deepEqual(resolveInvoicePageMarginsMm(true, 45, 0), {
      top: 45,
      bottom: 14,
      sides: 14,
    });
    assert.deepEqual(resolveInvoicePageMarginsMm(true, 35, 22), {
      top: 35,
      bottom: 22,
      sides: 14,
    });
    assert.deepEqual(resolveInvoicePageMarginsMm(true, 0, 0), {
      top: 14,
      bottom: 14,
      sides: 14,
    });
  });

  it("returns localized bilingual labels for units, hours, days, and qty", () => {
    assert.equal(getQuantityColumnLabels(undefined).en, "Units");
    assert.equal(getQuantityColumnLabels("units").ar, "الوحدات");
    assert.deepEqual(getQuantityColumnLabels("hours"), {
      en: "Hours",
      ar: "الساعات",
      rateEn: "Rate",
      rateAr: "السعر",
    });
    assert.equal(getQuantityColumnLabels("days").en, "Days");
    assert.equal(getQuantityColumnLabels("days").rateEn, "Rate");
    assert.equal(getQuantityColumnLabels("qty").en, "Qty");
  });

  it("renders official Saudi Riyal SVG for SAR and keeps code for other currencies", () => {
    assert.equal(isSaudiRiyal("sar"), true);
    assert.equal(isSaudiRiyal("USD"), false);
    assert.equal(formatMoneyNumber(2000), "2,000.00");

    const sarHtml = renderMoneyHtml(2000, "SAR");
    assert.ok(sarHtml.includes('class="sar-symbol"'));
    assert.ok(sarHtml.includes('dir="ltr"'));
    assert.ok(sarHtml.includes("2,000.00"));
    assert.ok(!sarHtml.includes("SAR 2,000.00"));

    const negSarHtml = renderMoneyHtml(50, "SAR", true);
    assert.ok(negSarHtml.includes('-<svg class="sar-symbol"'));

    const usdHtml = renderMoneyHtml(500, "USD");
    assert.ok(usdHtml.includes("USD 500.00"));
    assert.ok(!usdHtml.includes("sar-symbol"));
  });
});
