import { parseAmount } from "./money";

/**
 * The price on a bought grocery row (QA 2026-12-02 F-05). `grocery_items.actual_cost`
 * is NUMERIC(10,2), so nothing above this fits.
 */
export const MAX_PRICE = 99_999_999.99;

export type PriceReading =
  | { kind: "empty" }
  | { kind: "ok"; value: number }
  | { kind: "invalid"; reason: "negative" | "notNumber" | "tooBig" };

/**
 * What stays in the field as she types: digits, a point, a comma and a minus.
 * Letters and symbols are dropped on the spot. The minus is kept so a negative
 * is told so (`readPrice`) rather than turned into a positive price.
 */
export function sanitizePriceInput(text: string): string {
  return text.replace(/[^\d.,-]/g, "");
}

/** Digits with commas only as thousands groups ("1,500", "12,345.5"), or none. */
const GROUPED = /^(\d{1,3}(,\d{3})+|\d*)(\.\d*)?$/;

/**
 * A typed price. A comma is a thousands separator, as amounts are written in
 * the Philippines (lib/money.ts `parseAmount`), so "1,500" is 1500; a comma
 * anywhere else ("1,5") is not read as a decimal, it is refused so a price is
 * never silently 10 times what she meant.
 */
export function readPrice(text: string): PriceReading {
  const t = text.replace(/[\s₱]/g, "");
  if (t === "") return { kind: "empty" };
  if (t.startsWith("-")) {
    const rest = t.slice(1);
    return GROUPED.test(rest) && /\d/.test(rest)
      ? { kind: "invalid", reason: "negative" }
      : { kind: "invalid", reason: "notNumber" };
  }
  if (!GROUPED.test(t) || !/\d/.test(t)) return { kind: "invalid", reason: "notNumber" };
  const value = parseAmount(t);
  if (value === null) return { kind: "invalid", reason: "notNumber" };
  if (!Number.isFinite(value) || value > MAX_PRICE) return { kind: "invalid", reason: "tooBig" };
  return { kind: "ok", value };
}
