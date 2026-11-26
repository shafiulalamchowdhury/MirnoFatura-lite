import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  ensureDataDirectories,
  getLogosDir,
  getStampsDir,
  getUploadsDir,
} from "@/lib/paths";

export type AssetKind = "logos" | "stamps";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

const MAX_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateImageUpload(mimeType: string, byteLength: number): string {
  const ext = ALLOWED_MIME_TYPES[mimeType];
  if (!ext) {
    throw new Error("Unsupported image format. Allowed formats: PNG, JPEG, WebP.");
  }
  if (byteLength <= 0 || byteLength > MAX_ASSET_BYTES) {
    throw new Error("Image size must be between 1 byte and 5 MB.");
  }
  return ext;
}

/**
 * Saves an uploaded image buffer into `data/uploads/<kind>/<uuid>.<ext>`
 * and returns a normalized forward-slash relative path (e.g. `logos/abc.png`).
 */
export function saveAssetFile(
  kind: AssetKind,
  buffer: Buffer,
  mimeType: string
): string {
  ensureDataDirectories();
  const ext = validateImageUpload(mimeType, buffer.byteLength);
  const fileName = `${crypto.randomUUID()}${ext}`;
  const targetDir = kind === "logos" ? getLogosDir() : getStampsDir();
  const fullPath = path.join(/*turbopackIgnore: true*/ targetDir, fileName);

  fs.writeFileSync(fullPath, buffer);
  return `${kind}/${fileName}`;
}

/**
 * Resolves a stored relative asset path safely inside `data/uploads/`.
 * Returns null if the path attempts traversal or does not exist.
 */
export function resolveAssetFilePath(relativePath: string): string | null {
  const uploadsRoot = path.resolve(getUploadsDir());
  const normalized = relativePath.replace(/^\/+/, "");
  const resolved = path.resolve(uploadsRoot, normalized);

  if (!resolved.startsWith(uploadsRoot + path.sep)) {
    return null;
  }

  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return null;
  }

  return resolved;
}

/**
 * Deletes a previously stored asset if it exists inside `data/uploads/`.
 */
export function deleteAssetFile(relativePath: string | null | undefined): void {
  if (!relativePath) return;
  const resolved = resolveAssetFilePath(relativePath);
  if (resolved) {
    fs.unlinkSync(resolved);
  }
}

export function getMimeTypeForPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}
