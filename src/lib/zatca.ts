/**
 * Offline ZATCA Phase 1 (Generation Phase) TLV Base64 QR encoder & decoder.
 * Isomorphic: runs identically in Node.js and the browser using TextEncoder / Uint8Array.
 *
 * TLV Tags (ZATCA E-Invoicing Phase 1 Specification):
 *  1 - Seller's Name (UTF-8)
 *  2 - Seller's VAT Registration Number (15 digits)
 *  3 - Invoice Timestamp (ISO 8601, e.g. 2022-04-25T15:30:00Z)
 *  4 - Invoice Total (with VAT, 2 decimal places)
 *  5 - VAT Total (2 decimal places)
 */

export interface ZatcaPhase1Payload {
  sellerName: string;
  vatNumber: string;
  timestamp: string;
  invoiceTotal: number | string;
  vatTotal: number | string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function formatAmount(value: number | string): string {
  const num = typeof value === "string" ? Number.parseFloat(value) : value;
  if (!Number.isFinite(num)) return "0.00";
  return num.toFixed(2);
}

function encodeTlvField(tag: number, value: string): Uint8Array {
  const valueBytes = textEncoder.encode(value);
  if (valueBytes.length > 255) {
    throw new Error(
      `ZATCA TLV tag ${tag} exceeds maximum 255 UTF-8 bytes (${valueBytes.length} bytes).`
    );
  }
  const out = new Uint8Array(2 + valueBytes.length);
  out[0] = tag;
  out[1] = valueBytes.length;
  out.set(valueBytes, 2);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeZatcaPhase1Tlv(payload: ZatcaPhase1Payload): string {
  const sellerName = payload.sellerName.trim();
  const vatNumber = payload.vatNumber.trim();
  const timestamp = payload.timestamp.trim();

  if (!sellerName) {
    throw new Error("Seller name is required for ZATCA Phase 1 QR.");
  }
  if (!vatNumber) {
    throw new Error("Seller VAT number is required for ZATCA Phase 1 QR.");
  }
  if (!timestamp) {
    throw new Error("Invoice timestamp is required for ZATCA Phase 1 QR.");
  }

  const fields = [
    encodeTlvField(1, sellerName),
    encodeTlvField(2, vatNumber),
    encodeTlvField(3, timestamp),
    encodeTlvField(4, formatAmount(payload.invoiceTotal)),
    encodeTlvField(5, formatAmount(payload.vatTotal)),
  ];

  const totalLength = fields.reduce((sum, f) => sum + f.length, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const field of fields) {
    combined.set(field, offset);
    offset += field.length;
  }

  return bytesToBase64(combined);
}

export function decodeZatcaPhase1Tlv(base64: string): Record<number, string> {
  const bytes = base64ToBytes(base64);
  const result: Record<number, string> = {};
  let offset = 0;

  while (offset < bytes.length) {
    const tag = bytes[offset];
    const length = bytes[offset + 1];
    const valueBytes = bytes.slice(offset + 2, offset + 2 + length);
    result[tag] = textDecoder.decode(valueBytes);
    offset += 2 + length;
  }

  return result;
}
