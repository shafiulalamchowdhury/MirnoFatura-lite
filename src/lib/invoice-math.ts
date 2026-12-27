export type QuantityLabelMode = "units" | "hours" | "days" | "qty";

export interface QuantityColumnLabels {
  en: string;
  ar: string;
  rateEn: string;
  rateAr: string;
}

export const QUANTITY_LABEL_OPTIONS: Record<
  QuantityLabelMode,
  QuantityColumnLabels
> = {
  units: {
    en: "Units",
    ar: "الوحدات",
    rateEn: "Unit Price",
    rateAr: "سعر الوحدة",
  },
  hours: {
    en: "Hours",
    ar: "الساعات",
    rateEn: "Rate",
    rateAr: "السعر",
  },
  days: {
    en: "Days",
    ar: "الأيام",
    rateEn: "Rate",
    rateAr: "السعر",
  },
  qty: {
    en: "Qty",
    ar: "الكمية",
    rateEn: "Unit Price",
    rateAr: "سعر الوحدة",
  },
};

export function getQuantityColumnLabels(
  mode: QuantityLabelMode | string | null | undefined
): QuantityColumnLabels {
  if (mode && mode in QUANTITY_LABEL_OPTIONS) {
    return QUANTITY_LABEL_OPTIONS[mode as QuantityLabelMode];
  }
  return QUANTITY_LABEL_OPTIONS.units;
}

export interface LineItemCalcInput {
  quantity: number;
  unit_price: number;
  discount?: number;
  vat_rate: number;
}

export interface CalculatedLineItem {
  taxable_amount: number;
  vat_amount: number;
  line_total: number;
}

export interface InvoiceTotals {
  subtotal: number;
  discount_total: number;
  vat_total: number;
  grand_total: number;
  items: CalculatedLineItem[];
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateInvoiceTotals(
  items: LineItemCalcInput[],
  isNonVat = false
): InvoiceTotals {
  let subtotal = 0;
  let discountTotal = 0;
  let vatTotal = 0;
  let grandTotal = 0;

  const calculatedItems: CalculatedLineItem[] = items.map((item) => {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const price = Number.isFinite(item.unit_price)
      ? Math.max(0, item.unit_price)
      : 0;
    const rawLine = roundMoney(qty * price);
    const discount = Number.isFinite(item.discount ?? 0)
      ? Math.min(rawLine, Math.max(0, item.discount ?? 0))
      : 0;
    const taxable = roundMoney(rawLine - discount);
    const effectiveVatRate = isNonVat
      ? 0
      : Number.isFinite(item.vat_rate)
        ? Math.max(0, item.vat_rate)
        : 0;
    const vatAmount = roundMoney((taxable * effectiveVatRate) / 100);
    const lineTotal = roundMoney(taxable + vatAmount);

    subtotal = roundMoney(subtotal + rawLine);
    discountTotal = roundMoney(discountTotal + discount);
    vatTotal = roundMoney(vatTotal + vatAmount);
    grandTotal = roundMoney(grandTotal + lineTotal);

    return {
      taxable_amount: taxable,
      vat_amount: vatAmount,
      line_total: lineTotal,
    };
  });

  return {
    subtotal,
    discount_total: discountTotal,
    vat_total: vatTotal,
    grand_total: grandTotal,
    items: calculatedItems,
  };
}

export function formatMoneyNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatMoney(amount: number, currency = "SAR"): string {
  return `${currency} ${formatMoneyNumber(amount)}`;
}

export function formatInvoiceNumber(prefix: string, seq: number): string {
  const cleanPrefix = (prefix || "INV").trim();
  return `${cleanPrefix}-${String(Math.max(1, seq)).padStart(4, "0")}`;
}

/**
 * Returns YYYY-MM-DD in the user's local timezone (avoids UTC date-shift around midnight).
 */
export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface PageMarginsMm {
  top: number;
  bottom: number;
  sides: number;
}

export const DEFAULT_PAGE_MARGIN_MM = 14;
export const DEFAULT_HEADLESS_TOP_MM = 40;
export const DEFAULT_HEADLESS_BOTTOM_MM = 0;

/**
 * Resolves @page print/PDF margins in millimeters for standard vs. pre-printed letterhead sheets.
 */
export function resolveInvoicePageMarginsMm(
  isHeadless: boolean,
  headlessTopMm = DEFAULT_HEADLESS_TOP_MM,
  headlessBottomMm = DEFAULT_HEADLESS_BOTTOM_MM
): PageMarginsMm {
  if (!isHeadless) {
    return {
      top: DEFAULT_PAGE_MARGIN_MM,
      bottom: DEFAULT_PAGE_MARGIN_MM,
      sides: DEFAULT_PAGE_MARGIN_MM,
    };
  }

  const clampMm = (raw: number, fallback: number): number => {
    if (!Number.isFinite(raw)) return fallback;
    const bounded = Math.max(0, Math.min(150, raw));
    return Math.round(bounded * 10) / 10;
  };

  const requestedTop = clampMm(headlessTopMm, DEFAULT_HEADLESS_TOP_MM);
  const requestedBottom = clampMm(headlessBottomMm, DEFAULT_HEADLESS_BOTTOM_MM);

  return {
    top: requestedTop > 0 ? requestedTop : DEFAULT_PAGE_MARGIN_MM,
    bottom: requestedBottom > 0 ? requestedBottom : DEFAULT_PAGE_MARGIN_MM,
    sides: DEFAULT_PAGE_MARGIN_MM,
  };
}
