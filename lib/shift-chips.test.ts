import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { i18n } from "./i18n/instance";
import { restDayLabel, shiftHoursLabel } from "./shift-chips";

// Hours and shifts are hidden (lib/shift-section.ts). ON here keeps their rules
// tested for the day they come back; shift-section.test.ts tests them off.
vi.mock("./shift-section", () => ({ SHIFT_SECTION_ENABLED: true }));

// Rest days show and count only while HR does (hr-section.ts). ON keeps that
// behaviour tested; the "HR hidden" tests turn it off.
const hr = vi.hoisted(() => ({ on: true }));
vi.mock("./hr-section", () => ({
  get HR_SECTION_ENABLED() {
    return hr.on;
  },
  isWeeklyRestDay: (date: Date, day: number) => hr.on && date.getDay() === day,
}));

describe("header chips", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });
  afterEach(async () => {
    await i18n.changeLanguage("tl");
  });

  it("writes the hours as the drawing does", () => {
    expect(shiftHoursLabel("07:00:00", "19:00:00")).toBe("7 AM – 7 PM");
    expect(shiftHoursLabel("7:00", "19:30")).toBe("7 AM – 7:30 PM");
    expect(shiftHoursLabel("07:30:00", "19:00:00")).toBe("7:30 AM – 7 PM");
    expect(shiftHoursLabel("07:05", "19:59")).toBe("7:05 AM – 7:59 PM");
  });

  it("an overnight shift and midnight read", () => {
    expect(shiftHoursLabel("22:00:00", "06:00:00")).toBe("10 PM – 6 AM");
    expect(shiftHoursLabel("00:00:00", "12:00:00")).toBe("12 AM – 12 PM");
    expect(shiftHoursLabel("00:30", "12:30")).toBe("12:30 AM – 12:30 PM");
    expect(shiftHoursLabel("12:00", "23:59")).toBe("12 PM – 11:59 PM");
  });

  it("start after end and equal ends are written as given", () => {
    expect(shiftHoursLabel("19:00", "07:00")).toBe("7 PM – 7 AM");
    expect(shiftHoursLabel("08:00", "08:00")).toBe("8 AM – 8 AM");
    expect(shiftHoursLabel("08:30", "08:30")).toBe("8:30 AM – 8:30 AM");
  });

  it("drops the zero minutes only, in every language", async () => {
    await i18n.changeLanguage("ja");
    expect(shiftHoursLabel("07:00", "19:30")).toBe("午前7 – 午後7:30");
    await i18n.changeLanguage("zh-CN");
    expect(shiftHoursLabel("07:00", "19:30")).toBe("上午7 – 下午7:30");
    await i18n.changeLanguage("es");
    expect(shiftHoursLabel("07:00", "19:00")).not.toContain(":00");
  });

  it("no chip for a missing, empty or malformed time", () => {
    for (const bad of [null, undefined, "", "   ", "abc", "25:00:00", "7", "07:75", 7, {}]) {
      expect([String(bad), shiftHoursLabel(bad, "19:00:00")]).toEqual([String(bad), null]);
      expect([String(bad), shiftHoursLabel("07:00:00", bad)]).toEqual([String(bad), null]);
    }
  });

  it("names the rest day, Sunday first", () => {
    expect(restDayLabel(0)).toBe("Rest day: Sunday");
    expect(restDayLabel(6)).toBe("Rest day: Saturday");
  });

  it("no chip for a day that does not exist", () => {
    for (const bad of [-1, 7, 1.5, Number.NaN, null, undefined, "0", Infinity]) {
      expect([String(bad), restDayLabel(bad)]).toEqual([String(bad), null]);
    }
  });

  it("no rest day chip while HR is hidden", () => {
    hr.on = false;
    expect(restDayLabel(0)).toBeNull();
    hr.on = true;
  });

  it("follows her language", async () => {
    await i18n.changeLanguage("es");
    expect(restDayLabel(0)).toBe("Descanso: domingo");
  });
});
