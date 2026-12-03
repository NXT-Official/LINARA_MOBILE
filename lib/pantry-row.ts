import { unitFor } from "./pantry";

/**
 * Pure rules for one pantry row (member reference, page 10): when "Running
 * low" shows, how "Keep at least 6 pcs" is put together, and what − and +
 * do to the count. Values may arrive from the API as strings or null, so
 * everything is read through `toCount`.
 */

/** A finite number, or null for null, blank, junk, NaN and the infinities. */
function toCount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Two decimals, so 0.1 + 0.2 reads as 0.3. Huge values are left alone (no overflow). */
function tidy(n: number): number {
  return Math.abs(n) >= 1e12 ? n : Math.round(n * 100) / 100;
}

/**
 * "Running low": the count is under the minimum. An item with no minimum
 * (zero, negative) is never low, and an unknown count or minimum is not
 * flagged either: a wrong warning is worse than none.
 */
export function isRunningLow(count: unknown, par: unknown): boolean {
  const c = toCount(count);
  const p = toCount(par);
  if (c === null || p === null || p <= 0) return false;
  return tidy(c) < tidy(p);
}

/**
 * The parts of "Keep at least {amount} {unit}": the amount as text and the
 * unit (singular at exactly one, trimmed, "" when missing). Null when there
 * is no minimum to show.
 */
export function minimumLine(par: unknown, unit: unknown): { amount: string; unit: string } | null {
  const p = toCount(par);
  if (p === null || p <= 0) return null;
  const u = typeof unit === "string" ? unit.trim() : "";
  return { amount: String(tidy(p)), unit: u ? unitFor(p, u) : "" };
}

/** The count after a tap on − or +: never below zero, never NaN or Infinity. */
export function steppedQty(current: unknown, delta: number): number {
  const c = toCount(current) ?? 0;
  const d = toCount(delta) ?? 0;
  const next = tidy(c + d);
  return Number.isFinite(next) ? Math.max(0, next) : Math.max(0, c);
}

/**
 * Stock items by shelf, in the given shelf order; empty shelves are left
 * out, order within a shelf is kept, and an item with an unknown shelf goes
 * last under its own name so it is never dropped.
 */
export function groupByShelf<T extends { category: string }>(
  items: readonly T[],
  order: readonly string[],
): { category: string; items: T[] }[] {
  const known = new Map<string, T[]>(order.map((c) => [c, []]));
  const extra = new Map<string, T[]>();
  for (const item of items) {
    const bucket = known.get(item.category) ?? extra.get(item.category);
    if (bucket) bucket.push(item);
    else extra.set(item.category, [item]);
  }
  return [...known, ...extra]
    .filter(([, list]) => list.length > 0)
    .map(([category, list]) => ({ category, items: list }));
}
