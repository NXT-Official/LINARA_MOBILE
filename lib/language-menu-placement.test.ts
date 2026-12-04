import { describe, expect, it } from "vitest";

import { languageMenuPlacement } from "./language-menu-placement";

const base = { windowHeight: 873, rows: 5, rowHeight: 44, gap: 8, margin: 16 };

describe("languageMenuPlacement", () => {
  it("drops under the chip when every row fits there (sign-in screen, chip at the top)", () => {
    const p = languageMenuPlacement({ ...base, chipTop: 54, chipHeight: 32 });
    expect(p).toEqual({ side: "below", offset: 94, maxHeight: 873 - 94 - 16 });
    expect(p.maxHeight).toBeGreaterThanOrEqual(5 * 44);
  });

  it("opens above the chip when the rows do not fit under it (account sheet, chip near the bottom)", () => {
    // Xiaomi 12 Lite, 2026-12-04: the chip sat at about y 700 of 873 and only 2.5 of 5 rows showed.
    const p = languageMenuPlacement({ ...base, chipTop: 700, chipHeight: 32 });
    expect(p.side).toBe("above");
    // `offset` is the distance from the window's bottom edge to the list's bottom edge.
    expect(p.offset).toBe(873 - 700 + 8);
    expect(p.maxHeight).toBe(700 - 8 - 16);
    expect(p.maxHeight).toBeGreaterThanOrEqual(5 * 44);
  });

  it("stays below when it does not fit but there is even less room above", () => {
    const p = languageMenuPlacement({ ...base, windowHeight: 300, chipTop: 100, chipHeight: 32 });
    expect(p.side).toBe("below");
    expect(p.maxHeight).toBe(300 - 140 - 16);
  });

  it("stays below at the exact fit and flips one pixel past it", () => {
    // Room below = windowHeight - (chipTop + chipHeight + gap) - margin = 220 = 5 rows.
    const fits = languageMenuPlacement({
      ...base,
      chipTop: 873 - 16 - 220 - 8 - 32,
      chipHeight: 32,
    });
    expect(fits.side).toBe("below");
    expect(fits.maxHeight).toBe(220);
    const tight = languageMenuPlacement({
      ...base,
      chipTop: 873 - 16 - 220 - 8 - 32 + 1,
      chipHeight: 32,
    });
    expect(tight.side).toBe("above");
  });

  it("never returns less than two rows of height, even on a tiny or broken window", () => {
    for (const windowHeight of [0, 40, -5, Number.NaN]) {
      const p = languageMenuPlacement({ ...base, windowHeight, chipTop: 10, chipHeight: 32 });
      expect(p.maxHeight).toBeGreaterThanOrEqual(88);
      expect(Number.isFinite(p.offset)).toBe(true);
    }
  });

  it("falls back to below at the given spot when the chip could not be measured", () => {
    for (const chipTop of [Number.NaN, Number.POSITIVE_INFINITY, -200]) {
      const p = languageMenuPlacement({ ...base, chipTop, chipHeight: 32, fallbackTop: 96 });
      expect(p).toEqual({ side: "below", offset: 96, maxHeight: 873 - 96 - 16 });
    }
    const zero = languageMenuPlacement({ ...base, chipTop: 0, chipHeight: 0, fallbackTop: 96 });
    expect(zero).toEqual({ side: "below", offset: 96, maxHeight: 873 - 96 - 16 });
  });

  it("treats a missing or silly row count as one row", () => {
    const p = languageMenuPlacement({ ...base, rows: 0, chipTop: 800, chipHeight: 32 });
    // One 44-pt row does not fit in the 17 pt left under the chip, so it opens above.
    expect(p.side).toBe("above");
    const q = languageMenuPlacement({ ...base, rows: Number.NaN, chipTop: 54, chipHeight: 32 });
    expect(q.side).toBe("below");
  });
});
