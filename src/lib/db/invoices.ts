import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import type {
  InvoiceItemRow,
  InvoiceRow,
  InvoiceStatus,
  ProfileRow,
} from "@/lib/db/schema";
import { getProfileById } from "@/lib/db/profiles";
import type { InvoiceInput } from "@/lib/validation";
import {
  calculateInvoiceTotals,
  formatInvoiceNumber,
  getLocalDateString,
  roundMoney,
} from "@/lib/invoice-math";
import { encodeZatcaPhase1Tlv } from "@/lib/zatca";

export interface InvoiceDetail {
  invoice: InvoiceRow;
  items: InvoiceItemRow[];
}

export interface InvoiceListItem extends InvoiceRow {
  profile_name_en: string;
}

function buildSellerBankDetails(profile: ProfileRow): string | null {
  const parts: string[] = [];
  if (profile.bank_name) parts.push(`Bank: ${profile.bank_name}`);
  if (profile.bank_account_name)
    parts.push(`Account: ${profile.bank_account_name}`);
  if (profile.iban) parts.push(`IBAN: ${profile.iban}`);
  return parts.length > 0 ? parts.join(" | ") : null;
}

function buildSellerAddress(
  street: string | null,
  city: string | null,
  postal: string | null,
  country: string
): string | null {
  const parts = [street, city, postal, country].filter(
    (p): p is string => Boolean(p && p.trim().length > 0)
  );
  return parts.length > 0 ? parts.join(", ") : null;
}

function computeZatcaTlv(
  enabled: boolean,
  invoiceType: string,
  sellerName: string,
  sellerVat: string | null,
  issueDateIso: string,
  grandTotal: number,
  vatTotal: number
): string | null {
  if (!enabled || invoiceType === "non_vat" || invoiceType === "quotation") {
    return null;
  }
  if (!sellerVat || !/^\d{15}$/.test(sellerVat)) {
    return null;
  }

  return encodeZatcaPhase1Tlv({
    sellerName,
    vatNumber: sellerVat,
    timestamp: issueDateIso,
    invoiceTotal: grandTotal,
    vatTotal,
  });
}

function normalizeIsoTimestamp(
  dateInput: string,
  existingTimestamp?: string
): string {
  const trimmed = dateInput.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    // Preserve exact timestamp if updating an invoice without changing its issue date
    if (existingTimestamp && existingTimestamp.startsWith(trimmed)) {
      return existingTimestamp;
    }
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    const offsetMin = -now.getTimezoneOffset();
    const sign = offsetMin >= 0 ? "+" : "-";
    const absMin = Math.abs(offsetMin);
    const oh = String(Math.floor(absMin / 60)).padStart(2, "0");
    const om = String(absMin % 60).padStart(2, "0");
    return `${trimmed}T${hh}:${mm}:${ss}${sign}${oh}:${om}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return trimmed;
}

function resolveAmountPaid(
  status: InvoiceStatus,
  grandTotal: number,
  requestedAmountPaid?: number,
  fallbackAmountPaid = 0
): number {
  if (status === "paid") return roundMoney(grandTotal);
  if (status === "draft" || status === "issued" || status === "cancelled") {
    return 0;
  }
  const raw =
    requestedAmountPaid !== undefined ? requestedAmountPaid : fallbackAmountPaid;
  return roundMoney(Math.min(grandTotal, Math.max(0, raw)));
}

export function listInvoices(filters?: {
  profileId?: string;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}): InvoiceListItem[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Record<string, string> = {};

  if (filters?.profileId && filters.profileId !== "all") {
    conditions.push("i.profile_id = @profileId");
    params.profileId = filters.profileId;
  }

  if (filters?.status && filters.status !== "all") {
    conditions.push("i.status = @status");
    params.status = filters.status;
  }

  if (filters?.search && filters.search.trim().length > 0) {
    conditions.push(
      `(i.invoice_number LIKE @q OR i.buyer_name_en LIKE @q OR i.buyer_name_ar LIKE @q OR i.seller_name_en LIKE @q)`
    );
    params.q = `%${filters.search.trim()}%`;
  }

  if (filters?.dateFrom && filters.dateFrom.trim().length > 0) {
    conditions.push("substr(i.issue_date, 1, 10) >= @dateFrom");
    params.dateFrom = filters.dateFrom.trim().slice(0, 10);
  }

  if (filters?.dateTo && filters.dateTo.trim().length > 0) {
    conditions.push("substr(i.issue_date, 1, 10) <= @dateTo");
    params.dateTo = filters.dateTo.trim().slice(0, 10);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  return db
    .prepare(
      `SELECT i.*, p.name_en AS profile_name_en
       FROM invoices i
       JOIN profiles p ON p.id = i.profile_id
       ${where}
       ORDER BY i.issue_date DESC, i.created_at DESC`
    )
    .all(params) as InvoiceListItem[];
}

export function getInvoiceById(id: string): InvoiceDetail | null {
  const db = getDb();
  const invoice = db
    .prepare("SELECT * FROM invoices WHERE id = ?")
    .get(id) as InvoiceRow | undefined;

  if (!invoice) return null;

  const items = db
    .prepare(
      "SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order ASC"
    )
    .all(id) as InvoiceItemRow[];

  return { invoice, items };
}

export function createInvoice(input: InvoiceInput): InvoiceDetail {
  const db = getDb();
  const profile = getProfileById(input.profile_id);
  if (!profile) {
    throw new Error("Selected business profile not found.");
  }

  const isNonVat =
    input.invoice_type === "non_vat" || input.invoice_type === "quotation";
  const totals = calculateInvoiceTotals(input.items, isNonVat);
  const issueDateIso = normalizeIsoTimestamp(input.issue_date);

  const sellerNameForQr =
    input.language_mode === "ar" && profile.name_ar
      ? profile.name_ar
      : profile.name_en;

  const zatcaTlv = computeZatcaTlv(
    input.zatca_qr_enabled,
    input.invoice_type,
    sellerNameForQr,
    profile.vat_number,
    issueDateIso,
    totals.grand_total,
    totals.vat_total
  );

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const expectedAutoNumber = formatInvoiceNumber(
    profile.invoice_prefix,
    profile.next_invoice_number
  );

  const buyerNameEn = input.buyer_name_en ?? input.buyer_name_ar ?? "";
  const amountPaid = resolveAmountPaid(
    input.status,
    totals.grand_total,
    input.amount_paid,
    0
  );

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO invoices (
        id, profile_id, client_id, invoice_number, invoice_type, status,
        issue_date, due_date, currency, language_mode,
        zatca_qr_enabled, zatca_qr_tlv,
        is_headless, headless_top_mm, headless_bottom_mm, quantity_label,
        seller_name_en, seller_name_ar, seller_vat_number, seller_cr_number,
        seller_address_en, seller_address_ar, seller_logo_path, seller_stamp_path, seller_bank_details,
        buyer_name_en, buyer_name_ar, buyer_vat_number, buyer_cr_number,
        buyer_address_en, buyer_address_ar, buyer_email, buyer_phone,
        subtotal, discount_total, vat_total, grand_total, amount_paid,
        notes_en, notes_ar, payment_terms, created_at, updated_at
      ) VALUES (
        @id, @profile_id, @client_id, @invoice_number, @invoice_type, @status,
        @issue_date, @due_date, @currency, @language_mode,
        @zatca_qr_enabled, @zatca_qr_tlv,
        @is_headless, @headless_top_mm, @headless_bottom_mm, @quantity_label,
        @seller_name_en, @seller_name_ar, @seller_vat_number, @seller_cr_number,
        @seller_address_en, @seller_address_ar, @seller_logo_path, @seller_stamp_path, @seller_bank_details,
        @buyer_name_en, @buyer_name_ar, @buyer_vat_number, @buyer_cr_number,
        @buyer_address_en, @buyer_address_ar, @buyer_email, @buyer_phone,
        @subtotal, @discount_total, @vat_total, @grand_total, @amount_paid,
        @notes_en, @notes_ar, @payment_terms, @created_at, @updated_at
      )`
    ).run({
      id,
      profile_id: profile.id,
      client_id: input.client_id,
      invoice_number: input.invoice_number,
      invoice_type: input.invoice_type,
      status: input.status,
      issue_date: issueDateIso,
      due_date: input.due_date,
      currency: input.currency,
      language_mode: input.language_mode,
      zatca_qr_enabled: input.zatca_qr_enabled ? 1 : 0,
      zatca_qr_tlv: zatcaTlv,
      is_headless: input.is_headless ? 1 : 0,
      headless_top_mm: input.headless_top_mm,
      headless_bottom_mm: input.headless_bottom_mm,
      quantity_label: input.quantity_label,
      seller_name_en: profile.name_en,
      seller_name_ar: profile.name_ar,
      seller_vat_number: profile.vat_number,
      seller_cr_number: profile.cr_number,
      seller_address_en: buildSellerAddress(
        profile.address_en,
        profile.city,
        profile.postal_code,
        profile.country
      ),
      seller_address_ar: profile.address_ar,
      seller_logo_path: profile.logo_path,
      seller_stamp_path: profile.stamp_path,
      seller_bank_details: buildSellerBankDetails(profile),
      buyer_name_en: buyerNameEn,
      buyer_name_ar: input.buyer_name_ar,
      buyer_vat_number: input.buyer_vat_number,
      buyer_cr_number: input.buyer_cr_number,
      buyer_address_en: input.buyer_address_en,
      buyer_address_ar: input.buyer_address_ar,
      buyer_email: input.buyer_email,
      buyer_phone: input.buyer_phone,
      subtotal: totals.subtotal,
      discount_total: totals.discount_total,
      vat_total: totals.vat_total,
      grand_total: totals.grand_total,
      amount_paid: amountPaid,
      notes_en: input.notes_en,
      notes_ar: input.notes_ar,
      payment_terms: input.payment_terms,
      created_at: now,
      updated_at: now,
    });

    const insertItem = db.prepare(
      `INSERT INTO invoice_items (
        id, invoice_id, sort_order, description_en, description_ar,
        quantity, unit_price, discount, vat_rate, vat_amount, line_total
      ) VALUES (
        @id, @invoice_id, @sort_order, @description_en, @description_ar,
        @quantity, @unit_price, @discount, @vat_rate, @vat_amount, @line_total
      )`
    );

    input.items.forEach((item, index) => {
      const calc = totals.items[index];
      insertItem.run({
        id: crypto.randomUUID(),
        invoice_id: id,
        sort_order: index,
        description_en: item.description_en ?? item.description_ar ?? "",
        description_ar: item.description_ar,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount: item.discount,
        vat_rate: isNonVat ? 0 : item.vat_rate,
        vat_amount: calc.vat_amount,
        line_total: calc.line_total,
      });
    });

    if (input.invoice_number === expectedAutoNumber) {
      db.prepare(
        "UPDATE profiles SET next_invoice_number = next_invoice_number + 1, updated_at = ? WHERE id = ?"
      ).run(now, profile.id);
    }
  });

  tx();
  return getInvoiceById(id)!;
}

export function updateInvoice(
  id: string,
  input: InvoiceInput
): InvoiceDetail | null {
  const db = getDb();
  const existing = getInvoiceById(id);
  if (!existing) return null;

  const profile = getProfileById(input.profile_id);
  if (!profile) {
    throw new Error("Selected business profile not found.");
  }

  const isNonVat =
    input.invoice_type === "non_vat" || input.invoice_type === "quotation";
  const totals = calculateInvoiceTotals(input.items, isNonVat);
  const issueDateIso = normalizeIsoTimestamp(
    input.issue_date,
    existing.invoice.issue_date
  );

  // Preserve historical seller snapshot for already-issued invoices unless the profile itself changed
  const refreshSellerSnapshot =
    existing.invoice.status === "draft" ||
    existing.invoice.profile_id !== profile.id;

  const sellerNameEn = refreshSellerSnapshot
    ? profile.name_en
    : existing.invoice.seller_name_en;
  const sellerNameAr = refreshSellerSnapshot
    ? profile.name_ar
    : existing.invoice.seller_name_ar;
  const sellerVatNumber = refreshSellerSnapshot
    ? profile.vat_number
    : existing.invoice.seller_vat_number;
  const sellerCrNumber = refreshSellerSnapshot
    ? profile.cr_number
    : existing.invoice.seller_cr_number;
  const sellerAddressEn = refreshSellerSnapshot
    ? buildSellerAddress(
        profile.address_en,
        profile.city,
        profile.postal_code,
        profile.country
      )
    : existing.invoice.seller_address_en;
  const sellerAddressAr = refreshSellerSnapshot
    ? profile.address_ar
    : existing.invoice.seller_address_ar;
  const sellerLogoPath = refreshSellerSnapshot
    ? profile.logo_path
    : existing.invoice.seller_logo_path;
  const sellerStampPath = refreshSellerSnapshot
    ? profile.stamp_path
    : existing.invoice.seller_stamp_path;
  const sellerBankDetails = refreshSellerSnapshot
    ? buildSellerBankDetails(profile)
    : existing.invoice.seller_bank_details;

  const sellerNameForQr =
    input.language_mode === "ar" && sellerNameAr ? sellerNameAr : sellerNameEn;

  const zatcaTlv = computeZatcaTlv(
    input.zatca_qr_enabled,
    input.invoice_type,
    sellerNameForQr,
    sellerVatNumber,
    issueDateIso,
    totals.grand_total,
    totals.vat_total
  );

  const buyerNameEn = input.buyer_name_en ?? input.buyer_name_ar ?? "";
  const amountPaid = resolveAmountPaid(
    input.status,
    totals.grand_total,
    input.amount_paid,
    existing.invoice.amount_paid
  );
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE invoices SET
        profile_id = @profile_id,
        client_id = @client_id,
        invoice_number = @invoice_number,
        invoice_type = @invoice_type,
        status = @status,
        issue_date = @issue_date,
        due_date = @due_date,
        currency = @currency,
        language_mode = @language_mode,
        zatca_qr_enabled = @zatca_qr_enabled,
        zatca_qr_tlv = @zatca_qr_tlv,
        is_headless = @is_headless,
        headless_top_mm = @headless_top_mm,
        headless_bottom_mm = @headless_bottom_mm,
        quantity_label = @quantity_label,
        seller_name_en = @seller_name_en,
        seller_name_ar = @seller_name_ar,
        seller_vat_number = @seller_vat_number,
        seller_cr_number = @seller_cr_number,
        seller_address_en = @seller_address_en,
        seller_address_ar = @seller_address_ar,
        seller_logo_path = @seller_logo_path,
        seller_stamp_path = @seller_stamp_path,
        seller_bank_details = @seller_bank_details,
        buyer_name_en = @buyer_name_en,
        buyer_name_ar = @buyer_name_ar,
        buyer_vat_number = @buyer_vat_number,
        buyer_cr_number = @buyer_cr_number,
        buyer_address_en = @buyer_address_en,
        buyer_address_ar = @buyer_address_ar,
        buyer_email = @buyer_email,
        buyer_phone = @buyer_phone,
        subtotal = @subtotal,
        discount_total = @discount_total,
        vat_total = @vat_total,
        grand_total = @grand_total,
        amount_paid = @amount_paid,
        notes_en = @notes_en,
        notes_ar = @notes_ar,
        payment_terms = @payment_terms,
        updated_at = @updated_at
      WHERE id = @id`
    ).run({
      id,
      profile_id: profile.id,
      client_id: input.client_id,
      invoice_number: input.invoice_number,
      invoice_type: input.invoice_type,
      status: input.status,
      issue_date: issueDateIso,
      due_date: input.due_date,
      currency: input.currency,
      language_mode: input.language_mode,
      zatca_qr_enabled: input.zatca_qr_enabled ? 1 : 0,
      zatca_qr_tlv: zatcaTlv,
      is_headless: input.is_headless ? 1 : 0,
      headless_top_mm: input.headless_top_mm,
      headless_bottom_mm: input.headless_bottom_mm,
      quantity_label: input.quantity_label,
      seller_name_en: sellerNameEn,
      seller_name_ar: sellerNameAr,
      seller_vat_number: sellerVatNumber,
      seller_cr_number: sellerCrNumber,
      seller_address_en: sellerAddressEn,
      seller_address_ar: sellerAddressAr,
      seller_logo_path: sellerLogoPath,
      seller_stamp_path: sellerStampPath,
      seller_bank_details: sellerBankDetails,
      buyer_name_en: buyerNameEn,
      buyer_name_ar: input.buyer_name_ar,
      buyer_vat_number: input.buyer_vat_number,
      buyer_cr_number: input.buyer_cr_number,
      buyer_address_en: input.buyer_address_en,
      buyer_address_ar: input.buyer_address_ar,
      buyer_email: input.buyer_email,
      buyer_phone: input.buyer_phone,
      subtotal: totals.subtotal,
      discount_total: totals.discount_total,
      vat_total: totals.vat_total,
      grand_total: totals.grand_total,
      amount_paid: amountPaid,
      notes_en: input.notes_en,
      notes_ar: input.notes_ar,
      payment_terms: input.payment_terms,
      updated_at: now,
    });

    db.prepare("DELETE FROM invoice_items WHERE invoice_id = ?").run(id);

    const insertItem = db.prepare(
      `INSERT INTO invoice_items (
        id, invoice_id, sort_order, description_en, description_ar,
        quantity, unit_price, discount, vat_rate, vat_amount, line_total
      ) VALUES (
        @id, @invoice_id, @sort_order, @description_en, @description_ar,
        @quantity, @unit_price, @discount, @vat_rate, @vat_amount, @line_total
      )`
    );

    input.items.forEach((item, index) => {
      const calc = totals.items[index];
      insertItem.run({
        id: crypto.randomUUID(),
        invoice_id: id,
        sort_order: index,
        description_en: item.description_en ?? item.description_ar ?? "",
        description_ar: item.description_ar,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount: item.discount,
        vat_rate: isNonVat ? 0 : item.vat_rate,
        vat_amount: calc.vat_amount,
        line_total: calc.line_total,
      });
    });
  });

  tx();
  return getInvoiceById(id);
}

export function deleteInvoice(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM invoices WHERE id = ?").run(id);
  return result.changes > 0;
}

export function updateInvoiceStatus(
  id: string,
  status: InvoiceStatus,
  requestedAmountPaid?: number
): InvoiceRow | null {
  const db = getDb();
  const existing = getInvoiceById(id);
  if (!existing) return null;

  const amountPaid = resolveAmountPaid(
    status,
    existing.invoice.grand_total,
    requestedAmountPaid,
    existing.invoice.amount_paid
  );

  const now = new Date().toISOString();
  db.prepare(
    "UPDATE invoices SET status = ?, amount_paid = ?, updated_at = ? WHERE id = ?"
  ).run(status, amountPaid, now, id);

  return getInvoiceById(id)?.invoice ?? null;
}

export function duplicateInvoice(id: string): InvoiceDetail | null {
  const existing = getInvoiceById(id);
  if (!existing) return null;

  const profile = getProfileById(existing.invoice.profile_id);
  if (!profile) {
    throw new Error("Associated business profile not found.");
  }

  const nextNumber = formatInvoiceNumber(
    profile.invoice_prefix,
    profile.next_invoice_number
  );

  return createInvoice({
    profile_id: existing.invoice.profile_id,
    client_id: existing.invoice.client_id,
    invoice_number: nextNumber,
    invoice_type: existing.invoice.invoice_type,
    status: "draft",
    issue_date: getLocalDateString(),
    due_date: null,
    currency: existing.invoice.currency,
    language_mode: existing.invoice.language_mode,
    zatca_qr_enabled: existing.invoice.zatca_qr_enabled === 1,
    is_headless: existing.invoice.is_headless === 1,
    headless_top_mm: existing.invoice.headless_top_mm,
    headless_bottom_mm: existing.invoice.headless_bottom_mm,
    quantity_label: existing.invoice.quantity_label ?? "units",
    amount_paid: 0,
    buyer_name_en: existing.invoice.buyer_name_en,
    buyer_name_ar: existing.invoice.buyer_name_ar,
    buyer_vat_number: existing.invoice.buyer_vat_number,
    buyer_cr_number: existing.invoice.buyer_cr_number,
    buyer_address_en: existing.invoice.buyer_address_en,
    buyer_address_ar: existing.invoice.buyer_address_ar,
    buyer_email: existing.invoice.buyer_email,
    buyer_phone: existing.invoice.buyer_phone,
    notes_en: existing.invoice.notes_en,
    notes_ar: existing.invoice.notes_ar,
    payment_terms: existing.invoice.payment_terms,
    items: existing.items.map((it) => ({
      description_en: it.description_en,
      description_ar: it.description_ar,
      quantity: it.quantity,
      unit_price: it.unit_price,
      discount: it.discount,
      vat_rate: it.vat_rate,
    })),
  });
}

export interface CurrencyFinancialSummary {
  currency: string;
  totalInvoiced: number;
  totalVat: number;
  totalPaid: number;
  totalUnpaid: number;
  invoiceCount: number;
}

export function getDashboardFinancialStats(
  profileId?: string
): CurrencyFinancialSummary[] {
  const db = getDb();
  const hasFilter = Boolean(profileId && profileId !== "all");
  const whereClause = hasFilter ? "WHERE profile_id = @profileId" : "";

  const rows = db
    .prepare(
      `SELECT
        currency,
        COUNT(CASE WHEN status != 'cancelled' AND invoice_type != 'quotation' THEN 1 END) AS invoiceCount,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND invoice_type != 'quotation' THEN grand_total ELSE 0 END), 0) AS totalInvoiced,
        COALESCE(SUM(CASE WHEN status != 'cancelled' AND invoice_type != 'quotation' THEN vat_total ELSE 0 END), 0) AS totalVat,
        COALESCE(SUM(CASE WHEN status IN ('paid', 'partially_paid') AND invoice_type != 'quotation' THEN amount_paid ELSE 0 END), 0) AS totalPaid,
        COALESCE(SUM(CASE WHEN status IN ('issued', 'partially_paid') AND invoice_type != 'quotation' THEN MAX(0, grand_total - amount_paid) ELSE 0 END), 0) AS totalUnpaid
       FROM invoices
       ${whereClause}
       GROUP BY currency
       ORDER BY COUNT(*) DESC, currency ASC`
    )
    .all(hasFilter ? { profileId } : {}) as CurrencyFinancialSummary[];

  if (rows.length > 0) {
    return rows.map((r) => ({
      ...r,
      totalInvoiced: roundMoney(r.totalInvoiced),
      totalVat: roundMoney(r.totalVat),
      totalPaid: roundMoney(r.totalPaid),
      totalUnpaid: roundMoney(r.totalUnpaid),
    }));
  }

  const currencyRow = db
    .prepare(
      hasFilter
        ? "SELECT currency FROM profiles WHERE id = @profileId LIMIT 1"
        : "SELECT currency FROM profiles WHERE is_archived = 0 ORDER BY is_default DESC, created_at ASC LIMIT 1"
    )
    .get(hasFilter ? { profileId } : {}) as { currency: string } | undefined;

  return [
    {
      currency: currencyRow?.currency ?? "SAR",
      totalInvoiced: 0,
      totalVat: 0,
      totalPaid: 0,
      totalUnpaid: 0,
      invoiceCount: 0,
    },
  ];
}
