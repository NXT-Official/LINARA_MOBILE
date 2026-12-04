export interface LanguageMenuPlacementInput {
  /** The chip's top edge and height in the window (measureInWindow). */
  chipTop: number;
  chipHeight: number;
  windowHeight: number;
  /** How many languages the list has, and one row's height. */
  rows: number;
  rowHeight: number;
  /** Gap between chip and list, and the list's margin to the window's edges. */
  gap: number;
  margin: number;
  /** Where the list drops when the chip could not be measured. */
  fallbackTop?: number;
}

export interface LanguageMenuPlacement {
  side: "below" | "above";
  /** below: the list's `top`. above: the list's `bottom` (from the window's bottom edge). */
  offset: number;
  maxHeight: number;
}

const MIN_ROWS = 2;

/**
 * Where the sign-in style language list opens. Under the chip when every row
 * fits there; above it when they do not and there is more room above (the
 * account sheet puts the chip near the bottom of the screen: on a 393 x 873
 * phone only 2.5 of 5 rows showed, phone QA 2026-12-04). The list scrolls
 * inside `maxHeight` either way, never less than two rows.
 */
export function languageMenuPlacement(input: LanguageMenuPlacementInput): LanguageMenuPlacement {
  const num = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback);
  const gap = Math.max(0, num(input.gap, 0));
  const margin = Math.max(0, num(input.margin, 0));
  const rowHeight = Math.max(1, num(input.rowHeight, 44));
  const rows = Math.max(1, Math.floor(num(input.rows, 1)));
  const windowHeight = Math.max(0, num(input.windowHeight, 0));
  const floor = MIN_ROWS * rowHeight;
  const chipHeight = Math.max(0, num(input.chipHeight, 0));
  const measured =
    Number.isFinite(input.chipTop) && input.chipTop >= 0 && (input.chipTop > 0 || chipHeight > 0);

  const below = (top: number): LanguageMenuPlacement => ({
    side: "below",
    offset: top,
    maxHeight: Math.max(floor, windowHeight - top - margin),
  });
  if (!measured) return below(Math.max(0, num(input.fallbackTop ?? Number.NaN, 0)));

  const top = input.chipTop + chipHeight + gap;
  const roomBelow = windowHeight - top - margin;
  const roomAbove = input.chipTop - gap - margin;
  if (roomBelow >= rows * rowHeight || roomAbove <= roomBelow) return below(top);
  return {
    side: "above",
    offset: windowHeight - input.chipTop + gap,
    maxHeight: Math.max(floor, roomAbove),
  };
}
