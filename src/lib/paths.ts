import path from "node:path";
import fs from "node:fs";

/**
 * Resolves the root local data directory (cross-platform macOS & Windows).
 * Defaults to `<project-root>/data`, overridable via INVOICING_DATA_DIR.
 */
export function getDataDir(): string {
  const customDir = process.env.INVOICING_DATA_DIR;
  return customDir ? path.resolve(customDir) : path.join(process.cwd(), "data");
}

export function getDatabasePath(): string {
  return path.join(getDataDir(), "invoicing.db");
}

export function getUploadsDir(): string {
  return path.join(getDataDir(), "uploads");
}

export function getLogosDir(): string {
  return path.join(getUploadsDir(), "logos");
}

export function getStampsDir(): string {
  return path.join(getUploadsDir(), "stamps");
}

export function getBackupsDir(): string {
  return path.join(getDataDir(), "backups");
}

/**
 * Ensures all required local storage directories exist.
 */
export function ensureDataDirectories(): void {
  const dirs = [
    getDataDir(),
    getUploadsDir(),
    getLogosDir(),
    getStampsDir(),
    getBackupsDir(),
  ];

  for (const dir of dirs) {
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    }
  }
}
