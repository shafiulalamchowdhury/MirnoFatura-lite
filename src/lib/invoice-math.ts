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

export function formatMoney(amount: number, currency = "SAR"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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
