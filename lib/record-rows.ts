/**
 * Pure helpers for the My record screen: peso text, the living-arrangement
 * key and the row list. No React and no i18n import, so they test on their own.
 */

/** Largest amount written out in full; beyond this a Number is no longer exact. */
const MAX_PESO = Number.MAX_SAFE_INTEGER;

/**
 * "₱11,000": whole pesos with thousands separators (the rest of the app rounds
 * to the peso too). A negative reads "-₱1,200". Null for anything that is not
 * a usable amount (missing, NaN, infinite, text that is not a plain number,
 * or too big to be exact), so a screen can leave the row out instead of
 * showing "₱NaN".
 */
export function formatMoney(value: unknown): string | null {
  let n: number;
  if (typeof value === "number") {
    n = value;
  } else if (typeof value === "string") {
    const cleaned = value
      .trim()
      .replace(/^(-?)₱/, "$1")
      .replace(/,/g, "");
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    n = Number(cleaned);
  } else {
    return null;
  }
  if (!Number.isFinite(n)) return null;
  const whole = Math.round(Math.abs(n));
  if (whole > MAX_PESO) return null;
  const digits = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${n < 0 && whole > 0 ? "-" : ""}₱${digits}`;
}

export type LivingArrangementKey = "record.stayIn" | "record.stayOut" | "record.hindiNakalagay";

/** The message key for her living arrangement; unknown values read "Not recorded". */
export function livingArrangementKey(value: unknown): LivingArrangementKey {
  if (value === "live-in") return "record.stayIn";
  if (value === "live-out") return "record.stayOut";
  return "record.hindiNakalagay";
}

/** "7 AM – 7 PM", or null when either end is missing. */
export function joinRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string | null {
  const a = typeof start === "string" ? start.trim() : "";
  const b = typeof end === "string" ? end.trim() : "";
  return a && b ? `${a} – ${b}` : null;
}

export interface RecordRowInput {
  id: string;
  label: string;
  value: string | null | undefined;
}

export interface RecordRowItem {
  id: string;
  label: string;
  value: string;
  /** A line under the row: every row but the last. */
  divider: boolean;
}

const BROKEN_VALUE = /\b(undefined|null|NaN)\b/;

/**
 * The rows to draw, in order. A row with no label or no usable value is
 * left out (never an empty row, never "undefined"), and the dividers are
 * worked out after that, so the last row drawn has none.
 */
export function buildRecordRows(inputs: RecordRowInput[]): RecordRowItem[] {
  const kept = inputs.flatMap((r) => {
    const label = typeof r.label === "string" ? r.label.trim() : "";
    const value = typeof r.value === "string" ? r.value.trim() : "";
    if (!label || !value || BROKEN_VALUE.test(value)) return [];
    return [{ id: r.id, label, value }];
  });
  return kept.map((r, i) => ({ ...r, divider: i < kept.length - 1 }));
}
