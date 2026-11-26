import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import type { ClientRow } from "@/lib/db/schema";
import type { ClientInput } from "@/lib/validation";

export interface ClientWithProfile extends ClientRow {
  profile_name_en: string | null;
}

export function listClients(filters?: {
  search?: string;
  profileId?: string;
}): ClientWithProfile[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Record<string, string> = {};

  if (filters?.search && filters.search.trim().length > 0) {
    conditions.push(
      `(c.name_en LIKE @q OR c.name_ar LIKE @q OR c.vat_number LIKE @q OR c.cr_number LIKE @q OR c.email LIKE @q OR c.phone LIKE @q)`
    );
    params.q = `%${filters.search.trim()}%`;
  }

  if (filters?.profileId && filters.profileId !== "all") {
    if (filters.profileId === "shared") {
      conditions.push("c.profile_id IS NULL");
    } else {
      conditions.push("(c.profile_id = @profileId OR c.profile_id IS NULL)");
      params.profileId = filters.profileId;
    }
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  return db
    .prepare(
      `SELECT c.*, p.name_en AS profile_name_en
       FROM clients c
       LEFT JOIN profiles p ON p.id = c.profile_id
       ${whereClause}
       ORDER BY c.name_en COLLATE NOCASE ASC`
    )
    .all(params) as ClientWithProfile[];
}

export function getClientById(id: string): ClientWithProfile | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT c.*, p.name_en AS profile_name_en
       FROM clients c
       LEFT JOIN profiles p ON p.id = c.profile_id
       WHERE c.id = ?`
    )
    .get(id) as ClientWithProfile | undefined;
  return row ?? null;
}

export function createClient(input: ClientInput): ClientWithProfile {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO clients (
      id, profile_id, name_en, name_ar, cr_number, vat_number,
      email, phone, address_en, address_ar, city, postal_code, country,
      notes, created_at, updated_at
    ) VALUES (
      @id, @profile_id, @name_en, @name_ar, @cr_number, @vat_number,
      @email, @phone, @address_en, @address_ar, @city, @postal_code, @country,
      @notes, @created_at, @updated_at
    )`
  ).run({
    id,
    profile_id: input.profile_id,
    name_en: input.name_en,
    name_ar: input.name_ar,
    cr_number: input.cr_number,
    vat_number: input.vat_number,
    email: input.email,
    phone: input.phone,
    address_en: input.address_en,
    address_ar: input.address_ar,
    city: input.city,
    postal_code: input.postal_code,
    country: input.country,
    notes: input.notes,
    created_at: now,
    updated_at: now,
  });

  return getClientById(id)!;
}

export function updateClient(
  id: string,
  input: ClientInput
): ClientWithProfile | null {
  const db = getDb();
  const existing = getClientById(id);
  if (!existing) return null;

  const now = new Date().toISOString();

  db.prepare(
    `UPDATE clients SET
      profile_id = @profile_id,
      name_en = @name_en,
      name_ar = @name_ar,
      cr_number = @cr_number,
      vat_number = @vat_number,
      email = @email,
      phone = @phone,
      address_en = @address_en,
      address_ar = @address_ar,
      city = @city,
      postal_code = @postal_code,
      country = @country,
      notes = @notes,
      updated_at = @updated_at
    WHERE id = @id`
  ).run({
    id,
    profile_id: input.profile_id,
    name_en: input.name_en,
    name_ar: input.name_ar,
    cr_number: input.cr_number,
    vat_number: input.vat_number,
    email: input.email,
    phone: input.phone,
    address_en: input.address_en,
    address_ar: input.address_ar,
    city: input.city,
    postal_code: input.postal_code,
    country: input.country,
    notes: input.notes,
    updated_at: now,
  });

  return getClientById(id);
}

export function deleteClient(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM clients WHERE id = ?").run(id);
  return result.changes > 0;
}
