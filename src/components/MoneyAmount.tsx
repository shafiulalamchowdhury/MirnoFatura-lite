import {
  isSaudiRiyal,
  SAUDI_RIYAL_PATHS,
  SAUDI_RIYAL_VIEWBOX,
} from "@/lib/currency";
import { formatMoney, formatMoneyNumber } from "@/lib/invoice-math";

export function SaudiRiyalSymbol({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={SAUDI_RIYAL_VIEWBOX}
      role="img"
      aria-label="Saudi Riyal"
      style={{
        width: "0.895em",
        height: "1em",
        verticalAlign: "-0.12em",
      }}
      className={`inline-block shrink-0 ${className}`.trim()}
    >
      {SAUDI_RIYAL_PATHS.map((d) => (
        <path key={d.slice(0, 18)} fill="currentColor" d={d} />
      ))}
    </svg>
  );
}

export function CurrencyBadge({
  currency = "SAR",
  className = "",
}: {
  currency?: string | null;
  className?: string;
}) {
  if (isSaudiRiyal(currency)) {
    return <SaudiRiyalSymbol className={className} />;
  }
  return <span className={className}>{currency || "SAR"}</span>;
}

export function MoneyAmount({
  amount,
  currency = "SAR",
  negative = false,
  className = "",
}: {
  amount: number;
  currency?: string | null;
  negative?: boolean;
  className?: string;
}) {
  const code = currency || "SAR";
  const sign = negative ? "-" : "";

  if (isSaudiRiyal(code)) {
    return (
      <span
        dir="ltr"
        className={`inline-block whitespace-nowrap tabular-nums ${className}`.trim()}
      >
        {sign}
        <SaudiRiyalSymbol className="me-[0.28em]" />
        {formatMoneyNumber(amount)}
      </span>
    );
  }

  return (
    <span
      dir="ltr"
      className={`inline-block whitespace-nowrap tabular-nums ${className}`.trim()}
    >
      {sign}
      {formatMoney(amount, code)}
    </span>
  );
}
