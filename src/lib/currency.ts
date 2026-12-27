import { formatMoney, formatMoneyNumber } from "@/lib/invoice-math";

export const SAUDI_RIYAL_VIEWBOX = "0 0 1124.14 1256.39";

/**
 * Normalized filled glyph paths adhering to official Saudi Central Bank (SAMA) Saudi Riyal symbol proportions.
 */
export const SAUDI_RIYAL_PATHS = [
  "M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z",
  "M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z",
] as const;

export function isSaudiRiyal(currency: string | null | undefined): boolean {
  return (currency || "SAR").trim().toUpperCase() === "SAR";
}

function escapeHtmlBasic(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSaudiRiyalSvgHtml(): string {
  const pathsHtml = SAUDI_RIYAL_PATHS.map(
    (d) => `<path fill="currentColor" d="${d}"/>`
  ).join("");
  return `<svg class="sar-symbol" viewBox="${SAUDI_RIYAL_VIEWBOX}" role="img" aria-label="Saudi Riyal">${pathsHtml}</svg>`;
}

export function renderCurrencyLabelHtml(currency = "SAR"): string {
  if (isSaudiRiyal(currency)) {
    return renderSaudiRiyalSvgHtml();
  }
  return escapeHtmlBasic(currency);
}

export function renderMoneyHtml(
  amount: number,
  currency = "SAR",
  negative = false
): string {
  const sign = negative ? "-" : "";
  if (isSaudiRiyal(currency)) {
    return `<span class="money-val" dir="ltr">${sign}${renderSaudiRiyalSvgHtml()}${escapeHtmlBasic(formatMoneyNumber(amount))}</span>`;
  }
  return `<span class="money-val" dir="ltr">${sign}${escapeHtmlBasic(formatMoney(amount, currency))}</span>`;
}
