import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import type { ProfileRow } from "@/lib/db/schema";
import type { ProfileInput } from "@/lib/validation";
import { deleteAssetFile, type AssetKind } from "@/lib/storage";

export function listProfiles(includeArchived = false): ProfileRow[] {
  const db = getDb();
  const where = includeArchived ? "" : "WHERE is_archived = 0";
  return db
    .prepare(
      `SELECT * FROM profiles ${where} ORDER BY is_default DESC, created_at ASC`
    )
    .all() as ProfileRow[];
}

export function getProfileById(id: string): ProfileRow | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM profiles WHERE id = ?")
    .get(id) as ProfileRow | undefined;
  return row ?? null;
}

export function createProfile(input: ProfileInput): ProfileRow {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    const existingCount = (
      db
        .prepare("SELECT COUNT(*) AS count FROM profiles WHERE is_archived = 0")
        .get() as { count: number }
    ).count;

    const shouldBeDefault = input.is_default || existingCount === 0 ? 1 : 0;
    if (shouldBeDefault === 1) {
      db.prepare("UPDATE profiles SET is_default = 0").run();
    }

    db.prepare(
      `INSERT INTO profiles (
        id, name_en, name_ar, cr_number, vat_number, email, phone, website,
        address_en, address_ar, city, postal_code, country,
        bank_name, bank_account_name, iban,
        currency, default_vat_rate, zatca_qr_enabled, bilingual_enabled,
        invoice_prefix, next_invoice_number,
        default_notes_en, default_notes_ar,
        is_default, is_archived, created_at, updated_at
      ) VALUES (
        @id, @name_en, @name_ar, @cr_number, @vat_number, @email, @phone, @website,
        @address_en, @address_ar, @city, @postal_code, @country,
        @bank_name, @bank_account_name, @iban,
        @currency, @default_vat_rate, @zatca_qr_enabled, @bilingual_enabled,
        @invoice_prefix, @next_invoice_number,
        @default_notes_en, @default_notes_ar,
        @is_default, 0, @created_at, @updated_at
      )`
    ).run({
      id,
      name_en: input.name_en,
      name_ar: input.name_ar,
      cr_number: input.cr_number,
      vat_number: input.vat_number,
      email: input.email,
      phone: input.phone,
      website: input.website,
      address_en: input.address_en,
      address_ar: input.address_ar,
      city: input.city,
      postal_code: input.postal_code,
      country: input.country,
      bank_name: input.bank_name,
      bank_account_name: input.bank_account_name,
      iban: input.iban,
      currency: input.currency,
      default_vat_rate: input.default_vat_rate,
      zatca_qr_enabled: input.zatca_qr_enabled ? 1 : 0,
      bilingual_enabled: input.bilingual_enabled ? 1 : 0,
      invoice_prefix: input.invoice_prefix,
      next_invoice_number: input.next_invoice_number,
      default_notes_en: input.default_notes_en,
      default_notes_ar: input.default_notes_ar,
      is_default: shouldBeDefault,
      created_at: now,
      updated_at: now,
    });
  });

  tx();
  return getProfileById(id)!;
}

export function updateProfile(id: string, input: ProfileInput): ProfileRow | null {
  const db = getDb();
  const existing = getProfileById(id);
  if (!existing) return null;

  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    const isDefault = input.is_default ? 1 : existing.is_default;
    if (input.is_default) {
      db.prepare("UPDATE profiles SET is_default = 0 WHERE id != ?").run(id);
    }

    db.prepare(
      `UPDATE profiles SET
        name_en = @name_en,
        name_ar = @name_ar,
        cr_number = @cr_number,
        vat_number = @vat_number,
        email = @email,
        phone = @phone,
        website = @website,
        address_en = @address_en,
        address_ar = @address_ar,
        city = @city,
        postal_code = @postal_code,
        country = @country,
        bank_name = @bank_name,
        bank_account_name = @bank_account_name,
        iban = @iban,
        currency = @currency,
        default_vat_rate = @default_vat_rate,
        zatca_qr_enabled = @zatca_qr_enabled,
        bilingual_enabled = @bilingual_enabled,
        invoice_prefix = @invoice_prefix,
        next_invoice_number = @next_invoice_number,
        default_notes_en = @default_notes_en,
        default_notes_ar = @default_notes_ar,
        is_default = @is_default,
        updated_at = @updated_at
      WHERE id = @id`
    ).run({
      id,
      name_en: input.name_en,
      name_ar: input.name_ar,
      cr_number: input.cr_number,
      vat_number: input.vat_number,
      email: input.email,
      phone: input.phone,
      website: input.website,
      address_en: input.address_en,
      address_ar: input.address_ar,
      city: input.city,
      postal_code: input.postal_code,
      country: input.country,
      bank_name: input.bank_name,
      bank_account_name: input.bank_account_name,
      iban: input.iban,
      currency: input.currency,
      default_vat_rate: input.default_vat_rate,
      zatca_qr_enabled: input.zatca_qr_enabled ? 1 : 0,
      bilingual_enabled: input.bilingual_enabled ? 1 : 0,
      invoice_prefix: input.invoice_prefix,
      next_invoice_number: input.next_invoice_number,
      default_notes_en: input.default_notes_en,
      default_notes_ar: input.default_notes_ar,
      is_default: isDefault,
      updated_at: now,
    });
  });

  tx();
  return getProfileById(id);
}

export function setDefaultProfile(id: string): ProfileRow | null {
  const db = getDb();
  const existing = getProfileById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    db.prepare("UPDATE profiles SET is_default = 0").run();
    db.prepare(
      "UPDATE profiles SET is_default = 1, updated_at = ? WHERE id = ?"
    ).run(now, id);
  });

  tx();
  return getProfileById(id);
}

export function updateProfileAsset(
  id: string,
  kind: AssetKind,
  relativePath: string | null
): ProfileRow | null {
  const db = getDb();
  const existing = getProfileById(id);
  if (!existing) return null;

  const oldPath = kind === "logos" ? existing.logo_path : existing.stamp_path;
  const column = kind === "logos" ? "logo_path" : "stamp_path";
  const now = new Date().toISOString();

  db.prepare(`UPDATE profiles SET ${column} = ?, updated_at = ? WHERE id = ?`).run(
    relativePath,
    now,
    id
  );

  if (oldPath && oldPath !== relativePath) {
    deleteAssetFile(oldPath);
  }

  return getProfileById(id);
}

export function deleteProfile(id: string): { deleted: boolean; reason?: string } {
  const db = getDb();
  const existing = getProfileById(id);
  if (!existing) {
    return { deleted: false, reason: "Profile not found." };
  }

  const invoiceCount = (
    db
      .prepare("SELECT COUNT(*) AS count FROM invoices WHERE profile_id = ?")
      .get(id) as { count: number }
  ).count;

  if (invoiceCount > 0) {
    return {
      deleted: false,
      reason: `Cannot delete profile because it has ${invoiceCount} saved invoice(s).`,
    };
  }

  const tx = db.transaction(() => {
    db.prepare("DELETE FROM profiles WHERE id = ?").run(id);

    if (existing.is_default === 1) {
      const next = db
        .prepare(
          "SELECT id FROM profiles WHERE is_archived = 0 ORDER BY created_at ASC LIMIT 1"
        )
        .get() as { id: string } | undefined;
      if (next) {
        db.prepare("UPDATE profiles SET is_default = 1 WHERE id = ?").run(
          next.id
        );
      }
    }
  });

  tx();
  deleteAssetFile(existing.logo_path);
  deleteAssetFile(existing.stamp_path);

  return { deleted: true };
}

export function setProfileArchived(
  id: string,
  archived: boolean
): ProfileRow | null {
  const db = getDb();
  const existing = getProfileById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE profiles SET is_archived = ?, is_default = CASE WHEN ? = 1 THEN 0 ELSE is_default END, updated_at = ? WHERE id = ?"
    ).run(archived ? 1 : 0, archived ? 1 : 0, now, id);

    if (archived && existing.is_default === 1) {
      const next = db
        .prepare(
          "SELECT id FROM profiles WHERE is_archived = 0 AND id != ? ORDER BY created_at ASC LIMIT 1"
        )
        .get(id) as { id: string } | undefined;
      if (next) {
        db.prepare("UPDATE profiles SET is_default = 1 WHERE id = ?").run(
          next.id
        );
      }
    }
  });

  tx();
  return getProfileById(id);
}
