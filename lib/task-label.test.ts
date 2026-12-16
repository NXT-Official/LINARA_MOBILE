import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { i18n } from "./i18n/instance";
import { noteStamp, taskSheetLabel } from "./task-label";

describe("task and note labels", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });
  afterEach(async () => {
    await i18n.changeLanguage("tl");
  });

  const nov17 = new Date(2026, 10, 17, 20, 40).toISOString();
  const nov18 = new Date(2026, 10, 18, 9, 0).toISOString();

  it("a note's line reads like the drawing", () => {
    expect(noteStamp(nov17)).toBe("Nov 17 · 8:40 PM");
  });

  it("the sheet's chip has the weekday, date and the span", () => {
    expect(taskSheetLabel(nov18, 90)).toBe("Wed, Nov 18 · 9:00 AM – 10:30 AM");
  });

  it("without a length, or with a junk one, it shows the start only", () => {
    for (const d of [undefined, null, 0, -30, Number.NaN, "90" as unknown as number]) {
      expect([String(d), taskSheetLabel(nov18, d)]).toEqual([String(d), "Wed, Nov 18 · 9:00 AM"]);
    }
  });

  it("midnight and noon use 12", () => {
    expect(noteStamp(new Date(2026, 10, 17, 0, 5).toISOString())).toBe("Nov 17 · 12:05 AM");
    expect(noteStamp(new Date(2026, 10, 17, 12, 0).toISOString())).toBe("Nov 17 · 12:00 PM");
  });

  it("a task that runs past midnight still reads", () => {
    const late = new Date(2026, 10, 18, 23, 30).toISOString();
    expect(taskSheetLabel(late, 60)).toBe("Wed, Nov 18 · 11:30 PM – 12:30 AM");
  });

  it("is empty for a date that is not one", () => {
    for (const bad of ["", "not a date", null, undefined, {}, [], Number.NaN]) {
      expect([String(bad), noteStamp(bad)]).toEqual([String(bad), ""]);
      expect([String(bad), taskSheetLabel(bad, 30)]).toEqual([String(bad), ""]);
    }
  });

  it("follows her language", async () => {
    await i18n.changeLanguage("tl");
    expect(noteStamp(nov17)).toBe("Nob 17 · 8:40 PM");
    expect(taskSheetLabel(nov18)).toBe("Miy, Nob 18 · 9:00 AM");
  });
});
