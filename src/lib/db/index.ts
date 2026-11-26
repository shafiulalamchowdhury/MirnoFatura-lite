import Database from "better-sqlite3";
import { ensureDataDirectories, getDatabasePath } from "@/lib/paths";
import { MIGRATIONS } from "@/lib/db/schema";

const globalForDb = globalThis as unknown as {
  __invoicingDb?: Database.Database;
};

function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare("SELECT version FROM schema_migrations")
    .all() as Array<{ version: number }>;
  const appliedVersions = new Set(appliedRows.map((row) => row.version));

  const insertMigration = db.prepare(
    "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)"
  );

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    const apply = db.transaction(() => {
      db.exec(migration.sql);
      insertMigration.run(
        migration.version,
        migration.name,
        new Date().toISOString()
      );
    });

    apply();
  }
}

export function getDb(): Database.Database {
  if (!globalForDb.__invoicingDb) {
    ensureDataDirectories();
    const dbPath = getDatabasePath();
    const db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");

    runMigrations(db);
    globalForDb.__invoicingDb = db;
  }

  return globalForDb.__invoicingDb;
}

export interface DatabaseHealth {
  ok: boolean;
  dbPath: string;
  schemaVersion: number;
  counts: {
    profiles: number;
    clients: number;
    invoices: number;
  };
}

export function getDatabaseHealth(): DatabaseHealth {
  const db = getDb();

  const versionRow = db
    .prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations")
    .get() as { version: number };

  const profilesCount = (
    db.prepare("SELECT COUNT(*) AS count FROM profiles").get() as {
      count: number;
    }
  ).count;

  const clientsCount = (
    db.prepare("SELECT COUNT(*) AS count FROM clients").get() as {
      count: number;
    }
  ).count;

  const invoicesCount = (
    db.prepare("SELECT COUNT(*) AS count FROM invoices").get() as {
      count: number;
    }
  ).count;

  return {
    ok: true,
    dbPath: getDatabasePath(),
    schemaVersion: versionRow.version,
    counts: {
      profiles: profilesCount,
      clients: clientsCount,
      invoices: invoicesCount,
    },
  };
}
