import type { MessageKey } from "./i18n/instance";
import { parseAmount } from "./money";

/**
 * The price on a bought grocery row (QA 2026-12-02 F-05). `grocery_items.actual_cost`
 * is NUMERIC(10,2), so nothing above this fits.
 */
export const MAX_PRICE = 99_999_999.99;
/** `MAX_PRICE` as she reads it, for the "too big" sentence. */
export const MAX_PRICE_TEXT = "99,999,999.99";

export type PriceReading =
  | { kind: "empty" }
  | { kind: "ok"; value: number }
  | { kind: "invalid"; reason: "negative" | "notNumber" | "tooBig" | "tooManyDecimals" };

/**
 * Full-width forms become ASCII (NFKC: "１２．５" is "12.5"), and Arabic-Indic
 * digits (U+0660 to U+0669, and the Persian U+06F0 to U+06F9) and their
 * decimal and thousands marks become ASCII digits, a point and a comma, so
 * a keyboard in another script does not make the digits vanish as typed.
 */
function toAsciiNumber(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

/**
 * What stays in the field as she types: digits, a point, a comma and a minus.
 * Letters and symbols are dropped on the spot. The minus is kept so a negative
 * is told so (`readPrice`) rather than turned into a positive price.
 */
export function sanitizePriceInput(text: string): string {
  return toAsciiNumber(text).replace(/[^0-9.,-]/g, "");
}

/**
 * A stored price as the field shows it: two decimals and thousands commas
 * ("1,500.50", "1,500.00"), the same text `readPrice` accepts back unchanged,
 * so focusing and leaving the field without typing never changes the value.
 */
export function formatPriceInput(value: number): string {
  const [whole, cents] = Math.abs(value).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  return `${value < 0 ? "-" : ""}${grouped}.${cents}`;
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
  const t = toAsciiNumber(text).replace(/[\s₱]/g, "");
  if (t === "") return { kind: "empty" };
  if (t.startsWith("-")) {
    const rest = t.slice(1);
    return GROUPED.test(rest) && /\d/.test(rest)
      ? { kind: "invalid", reason: "negative" }
      : { kind: "invalid", reason: "notNumber" };
  }
  if (!GROUPED.test(t) || !/\d/.test(t)) return { kind: "invalid", reason: "notNumber" };
  // NUMERIC(10,2) rounds a third decimal on its own ("1.239" would show 1.239
  // and store 1.24), so it is refused instead of silently changed.
  if ((t.split(".")[1] ?? "").length > 2) return { kind: "invalid", reason: "tooManyDecimals" };
  const value = parseAmount(t);
  if (value === null) return { kind: "invalid", reason: "notNumber" };
  if (!Number.isFinite(value) || value > MAX_PRICE) return { kind: "invalid", reason: "tooBig" };
  return { kind: "ok", value };
}

/** The sentence under the field for a price that was refused, each reason its own. */
export function priceErrorKey(
  reason: Extract<PriceReading, { kind: "invalid" }>["reason"],
): MessageKey {
  switch (reason) {
    case "negative":
      return "pantry.priceNegative";
    case "tooBig":
      return "pantry.priceTooBig";
    case "tooManyDecimals":
      return "pantry.priceTooManyDecimals";
    default:
      return "pantry.priceInvalid";
  }
}
