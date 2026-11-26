import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  ensureDataDirectories,
  getBackupsDir,
  getUploadsDir,
} from "@/lib/paths";
import { resolveAssetFilePath } from "@/lib/storage";

export interface BackupAssetEntry {
  relativePath: string;
  base64: string;
}

export interface BackupBundle {
  format: "mirnofatura-backup" | "local-invoicing-backup";
  version: 1;
  exportedAt: string;
  tables: {
    profiles: Record<string, unknown>[];
    clients: Record<string, unknown>[];
    invoices: Record<string, unknown>[];
    invoice_items: Record<string, unknown>[];
    app_settings: Record<string, unknown>[];
  };
  assets: BackupAssetEntry[];
}

const backupBundleSchema = z.object({
  format: z.enum(["mirnofatura-backup", "local-invoicing-backup"]),
  version: z.literal(1),
  exportedAt: z.string(),
  tables: z.object({
    profiles: z.array(z.record(z.string(), z.unknown())),
    clients: z.array(z.record(z.string(), z.unknown())),
    invoices: z.array(z.record(z.string(), z.unknown())),
    invoice_items: z.array(z.record(z.string(), z.unknown())),
    app_settings: z.array(z.record(z.string(), z.unknown())),
  }),
  assets: z.array(
    z.object({
      relativePath: z.string().min(1),
      base64: z.string(),
    })
  ),
});

function collectAssetPaths(
  profiles: Record<string, unknown>[],
  invoices: Record<string, unknown>[]
): string[] {
  const paths = new Set<string>();
  for (const p of profiles) {
    if (typeof p.logo_path === "string" && p.logo_path) paths.add(p.logo_path);
    if (typeof p.stamp_path === "string" && p.stamp_path)
      paths.add(p.stamp_path);
  }
  for (const inv of invoices) {
    if (typeof inv.seller_logo_path === "string" && inv.seller_logo_path)
      paths.add(inv.seller_logo_path);
    if (typeof inv.seller_stamp_path === "string" && inv.seller_stamp_path)
      paths.add(inv.seller_stamp_path);
  }
  return Array.from(paths);
}

export function createBackupBundle(): BackupBundle {
  const db = getDb();
  const profiles = db
    .prepare("SELECT * FROM profiles")
    .all() as Record<string, unknown>[];
  const clients = db
    .prepare("SELECT * FROM clients")
    .all() as Record<string, unknown>[];
  const invoices = db
    .prepare("SELECT * FROM invoices")
    .all() as Record<string, unknown>[];
  const invoice_items = db
    .prepare("SELECT * FROM invoice_items")
    .all() as Record<string, unknown>[];
  const app_settings = db
    .prepare("SELECT * FROM app_settings")
    .all() as Record<string, unknown>[];

  const assetPaths = collectAssetPaths(profiles, invoices);
  const assets: BackupAssetEntry[] = [];

  for (const rel of assetPaths) {
    const resolved = resolveAssetFilePath(rel);
    if (resolved) {
      assets.push({
        relativePath: rel,
        base64: fs.readFileSync(resolved).toString("base64"),
      });
    }
  }

  return {
    format: "mirnofatura-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    tables: {
      profiles,
      clients,
      invoices,
      invoice_items,
      app_settings,
    },
    assets,
  };
}

function insertRows(
  table: string,
  rows: Record<string, unknown>[]
): void {
  if (rows.length === 0) return;
  const db = getDb();

  const tableInfo = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as Array<{ name: string }>;
  const validCols = new Set(tableInfo.map((c) => c.name));

  for (const row of rows) {
    const cols = Object.keys(row).filter((k) => validCols.has(k));
    if (cols.length === 0) continue;
    const placeholders = cols.map((c) => `@${c}`).join(", ");
    const stmt = db.prepare(
      `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`
    );
    const params: Record<string, unknown> = {};
    for (const col of cols) {
      params[col] = row[col] ?? null;
    }
    stmt.run(params);
  }
}

export function restoreBackupBundle(raw: unknown): {
  restoredCounts: {
    profiles: number;
    clients: number;
    invoices: number;
    assets: number;
  };
  safetyBackupPath: string;
} {
  const parsed = backupBundleSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      "Invalid backup file format. Please select a backup exported from MirnoFatura (Lite)."
    );
  }

  const bundle = parsed.data;
  ensureDataDirectories();

  // Save a pre-restore safety snapshot locally before replacing data
  const safetyBundle = createBackupBundle();
  const safeStamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safetyBackupPath = path.join(
    /*turbopackIgnore: true*/ getBackupsDir(),
    `pre-restore-${safeStamp}.json`
  );
  fs.writeFileSync(safetyBackupPath, JSON.stringify(safetyBundle, null, 2));

  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM invoice_items").run();
    db.prepare("DELETE FROM invoices").run();
    db.prepare("DELETE FROM clients").run();
    db.prepare("DELETE FROM profiles").run();
    db.prepare("DELETE FROM app_settings").run();

    insertRows("profiles", bundle.tables.profiles);
    insertRows("clients", bundle.tables.clients);
    insertRows("invoices", bundle.tables.invoices);
    insertRows("invoice_items", bundle.tables.invoice_items);
    insertRows("app_settings", bundle.tables.app_settings);
  });

  tx();

  // Clear orphaned assets in logos/ & stamps/ before restoring bundle assets
  const uploadsRoot = path.resolve(getUploadsDir());
  for (const sub of ["logos", "stamps"]) {
    const subDir = path.join(/*turbopackIgnore: true*/ uploadsRoot, sub);
    if (!fs.existsSync(/*turbopackIgnore: true*/ subDir)) continue;
    for (const entry of fs.readdirSync(/*turbopackIgnore: true*/ subDir)) {
      const entryPath = path.join(/*turbopackIgnore: true*/ subDir, entry);
      if (fs.statSync(/*turbopackIgnore: true*/ entryPath).isFile()) {
        fs.unlinkSync(/*turbopackIgnore: true*/ entryPath);
      }
    }
  }

  let restoredAssets = 0;

  for (const asset of bundle.assets) {
    const cleanRel = asset.relativePath.replace(/^\/+/, "");
    const target = path.resolve(/*turbopackIgnore: true*/ uploadsRoot, cleanRel);
    if (!target.startsWith(uploadsRoot + path.sep)) {
      continue;
    }
    const dir = path.dirname(target);
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    }
    fs.writeFileSync(target, Buffer.from(asset.base64, "base64"));
    restoredAssets += 1;
  }

  return {
    restoredCounts: {
      profiles: bundle.tables.profiles.length,
      clients: bundle.tables.clients.length,
      invoices: bundle.tables.invoices.length,
      assets: restoredAssets,
    },
    safetyBackupPath,
  };
}
