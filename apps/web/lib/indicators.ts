import type { Exception, Result, Suggestion } from "./types";

export interface Indicators {
  open: number | null;
  high: number | null;
  overcharged: string | null;
  suggestions: number | null;
}

const DECIMAL = /^(\d+)(?:\.(\d{1,2}))?$/;

const cents = (value: string | null): bigint | null => {
  const parts = value === null ? null : DECIMAL.exec(value);
  if (!parts) return null;
  return (
    BigInt(parts[1]) * BigInt(100) + BigInt((parts[2] ?? "").padEnd(2, "0"))
  );
};

const brl = (total: bigint): string =>
  `${total / BigInt(100)}.${String(total % BigInt(100)).padStart(2, "0")}`;

const sum = (values: (string | null)[]): string | null => {
  let total = BigInt(0);
  for (const value of values) {
    const part = cents(value);
    if (part === null) return null;
    total += part;
  }
  return brl(total);
};

export function indicators(
  exceptions: Result<Exception>,
  suggestions: Result<Suggestion>,
): Indicators {
  const open = exceptions.ok
    ? exceptions.data.filter((e) => e.status === "OPEN" && !e.obsolete)
    : null;
  return {
    open: open?.length ?? null,
    high: open?.filter((e) => e.severity === "HIGH").length ?? null,
    overcharged: open
      ? sum(
          open
            .filter((e) => e.direction === "ABOVE")
            .map((e) => e.difference),
        )
      : null,
    suggestions: suggestions.ok ? suggestions.data.length : null,
  };
}
