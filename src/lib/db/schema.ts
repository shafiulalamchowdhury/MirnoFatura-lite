import type { QuantityLabelMode } from "@/lib/invoice-math";

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "initial_schema",
    sql: `
      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        name_en TEXT NOT NULL,
        name_ar TEXT,
        cr_number TEXT,
        vat_number TEXT,
        email TEXT,
        phone TEXT,
        website TEXT,
        address_en TEXT,
        address_ar TEXT,
        city TEXT,
        postal_code TEXT,
        country TEXT NOT NULL DEFAULT 'Saudi Arabia',
        logo_path TEXT,
        stamp_path TEXT,
        bank_name TEXT,
        bank_account_name TEXT,
        iban TEXT,
        currency TEXT NOT NULL DEFAULT 'SAR',
        default_vat_rate REAL NOT NULL DEFAULT 15.0,
        zatca_qr_enabled INTEGER NOT NULL DEFAULT 1,
        bilingual_enabled INTEGER NOT NULL DEFAULT 1,
        invoice_prefix TEXT NOT NULL DEFAULT 'INV',
        next_invoice_number INTEGER NOT NULL DEFAULT 1,
        default_notes_en TEXT,
        default_notes_ar TEXT,
        is_default INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS clients (
        id TEXT PRIMARY KEY,
        profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
        name_en TEXT NOT NULL,
        name_ar TEXT,
        cr_number TEXT,
        vat_number TEXT,
        email TEXT,
        phone TEXT,
        address_en TEXT,
        address_ar TEXT,
        city TEXT,
        postal_code TEXT,
        country TEXT NOT NULL DEFAULT 'Saudi Arabia',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
        client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
        invoice_number TEXT NOT NULL,
        invoice_type TEXT NOT NULL DEFAULT 'standard'
          CHECK (invoice_type IN ('standard', 'simplified', 'non_vat', 'quotation')),
        status TEXT NOT NULL DEFAULT 'draft'
          CHECK (status IN ('draft', 'issued', 'paid', 'partially_paid', 'cancelled')),
        issue_date TEXT NOT NULL,
        due_date TEXT,
        currency TEXT NOT NULL DEFAULT 'SAR',
        language_mode TEXT NOT NULL DEFAULT 'bilingual'
          CHECK (language_mode IN ('bilingual', 'en', 'ar')),
        zatca_qr_enabled INTEGER NOT NULL DEFAULT 1,
        zatca_qr_tlv TEXT,

        -- Seller snapshot at invoice creation/update time
        seller_name_en TEXT NOT NULL,
        seller_name_ar TEXT,
        seller_vat_number TEXT,
        seller_cr_number TEXT,
        seller_address_en TEXT,
        seller_address_ar TEXT,
        seller_logo_path TEXT,
        seller_stamp_path TEXT,
        seller_bank_details TEXT,

        -- Buyer snapshot at invoice creation/update time
        buyer_name_en TEXT NOT NULL,
        buyer_name_ar TEXT,
        buyer_vat_number TEXT,
        buyer_cr_number TEXT,
        buyer_address_en TEXT,
        buyer_address_ar TEXT,
        buyer_email TEXT,
        buyer_phone TEXT,

        subtotal REAL NOT NULL DEFAULT 0,
        discount_total REAL NOT NULL DEFAULT 0,
        vat_total REAL NOT NULL DEFAULT 0,
        grand_total REAL NOT NULL DEFAULT 0,
        amount_paid REAL NOT NULL DEFAULT 0,

        notes_en TEXT,
        notes_ar TEXT,
        payment_terms TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,

        UNIQUE(profile_id, invoice_number)
      );

      CREATE TABLE IF NOT EXISTS invoice_items (
        id TEXT PRIMARY KEY,
        invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        description_en TEXT NOT NULL,
        description_ar TEXT,
        quantity REAL NOT NULL DEFAULT 1,
        unit_price REAL NOT NULL DEFAULT 0,
        discount REAL NOT NULL DEFAULT 0,
        vat_rate REAL NOT NULL DEFAULT 15.0,
        vat_amount REAL NOT NULL DEFAULT 0,
        line_total REAL NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_clients_profile_id ON clients(profile_id);
      CREATE INDEX IF NOT EXISTS idx_clients_name_en ON clients(name_en);
      CREATE INDEX IF NOT EXISTS idx_invoices_profile_id ON invoices(profile_id);
      CREATE INDEX IF NOT EXISTS idx_invoices_client_id ON invoices(client_id);
      CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
      CREATE INDEX IF NOT EXISTS idx_invoices_issue_date ON invoices(issue_date);
      CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id);
    `,
  },
  {
    version: 2,
    name: "headless_letterhead_spacing",
    sql: `
      ALTER TABLE invoices ADD COLUMN is_headless INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE invoices ADD COLUMN headless_top_mm REAL NOT NULL DEFAULT 40;
      ALTER TABLE invoices ADD COLUMN headless_bottom_mm REAL NOT NULL DEFAULT 0;
    `,
  },
  {
    version: 3,
    name: "invoice_quantity_label",
    sql: `
      ALTER TABLE invoices ADD COLUMN quantity_label TEXT NOT NULL DEFAULT 'units'
        CHECK (quantity_label IN ('units', 'hours', 'days', 'qty'));
    `,
  },
];

export type { QuantityLabelMode };

export type InvoiceType = "standard" | "simplified" | "non_vat" | "quotation";
export type InvoiceStatus = "draft" | "issued" | "paid" | "partially_paid" | "cancelled";
export type LanguageMode = "bilingual" | "en" | "ar";

export interface ProfileRow {
  id: string;
  name_en: string;
  name_ar: string | null;
  cr_number: string | null;
  vat_number: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address_en: string | null;
  address_ar: string | null;
  city: string | null;
  postal_code: string | null;
  country: string;
  logo_path: string | null;
  stamp_path: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  iban: string | null;
  currency: string;
  default_vat_rate: number;
  zatca_qr_enabled: number;
  bilingual_enabled: number;
  invoice_prefix: string;
  next_invoice_number: number;
  default_notes_en: string | null;
  default_notes_ar: string | null;
  is_default: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface ClientRow {
  id: string;
  profile_id: string | null;
  name_en: string;
  name_ar: string | null;
  cr_number: string | null;
  vat_number: string | null;
  email: string | null;
  phone: string | null;
  address_en: string | null;
  address_ar: string | null;
  city: string | null;
  postal_code: string | null;
  country: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceRow {
  id: string;
  profile_id: string;
  client_id: string | null;
  invoice_number: string;
  invoice_type: InvoiceType;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string | null;
  currency: string;
  language_mode: LanguageMode;
  zatca_qr_enabled: number;
  zatca_qr_tlv: string | null;
  is_headless: number;
  headless_top_mm: number;
  headless_bottom_mm: number;
  quantity_label: QuantityLabelMode;
  seller_name_en: string;
  seller_name_ar: string | null;
  seller_vat_number: string | null;
  seller_cr_number: string | null;
  seller_address_en: string | null;
  seller_address_ar: string | null;
  seller_logo_path: string | null;
  seller_stamp_path: string | null;
  seller_bank_details: string | null;
  buyer_name_en: string;
  buyer_name_ar: string | null;
  buyer_vat_number: string | null;
  buyer_cr_number: string | null;
  buyer_address_en: string | null;
  buyer_address_ar: string | null;
  buyer_email: string | null;
  buyer_phone: string | null;
  subtotal: number;
  discount_total: number;
  vat_total: number;
  grand_total: number;
  amount_paid: number;
  notes_en: string | null;
  notes_ar: string | null;
  payment_terms: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItemRow {
  id: string;
  invoice_id: string;
  sort_order: number;
  description_en: string;
  description_ar: string | null;
  quantity: number;
  unit_price: number;
  discount: number;
  vat_rate: number;
  vat_amount: number;
  line_total: number;
}
