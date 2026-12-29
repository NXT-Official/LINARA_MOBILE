import { describe, expect, it, vi } from "vitest";

import {
  dayPhase,
  deckFor,
  focusIndex,
  greetingFor,
  isLaterThanToday,
  pickFocus,
  reopenedStatus,
  summarizeToday,
  type DayTicket,
} from "./today";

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

// Built from local parts, so these hold in any time zone the suite runs under.
const at = (d: number, h: number, m = 0) => new Date(2026, 8, d, h, m).toISOString();
const now = new Date(2026, 8, 30, 22, 0); // Wed 30 Sep, 10 PM

const t = (status: DayTicket["status"], scheduledStart: string, id = "x") => ({
  id,
  status,
  scheduledStart,
});

describe("isLaterThanToday", () => {
  it("keeps today, late or early, and carried-over tickets as today's", () => {
    expect(isLaterThanToday(t("todo", at(30, 0)), now)).toBe(false);
    expect(isLaterThanToday(t("todo", at(30, 23, 59)), now)).toBe(false);
    expect(isLaterThanToday(t("todo", at(25, 19, 30)), now)).toBe(false);
  });

  it("holds back anything from tomorrow's midnight on", () => {
    expect(isLaterThanToday(t("todo", at(31, 0)), now)).toBe(true); // Oct 1
  });

  it("never hides a ticket she has already started", () => {
    expect(isLaterThanToday(t("in_progress", at(31, 8)), now)).toBe(false);
  });
});

describe("pickFocus", () => {
  it("puts what she is doing first", () => {
    const list = [t("todo", at(30, 8), "a"), t("in_progress", at(30, 9), "b")];
    expect(pickFocus(list)?.id).toBe("b");
  });

  it("skips a ticket on hold while anything else is left", () => {
    const list = [t("blocked", at(30, 8), "a"), t("todo", at(30, 9), "b")];
    expect(pickFocus(list)?.id).toBe("b");
  });

  it("falls back to the ticket on hold, then to nothing", () => {
    expect(pickFocus([t("blocked", at(30, 8), "a")])?.id).toBe("a");
    expect(pickFocus([])).toBeNull();
  });
});

describe("summarizeToday", () => {
  it("counts today's and carried-over tickets, not finished old ones or tomorrow's", () => {
    const list = [
      t("done", at(30, 8)),
      t("done", at(30, 12)),
      t("blocked", at(30, 15)),
      t("todo", at(28, 19)), // carried over: counts
      t("done", at(28, 9)), // finished on an earlier day: doesn't
      t("todo", at(31, 7)), // tomorrow: doesn't
      t("cancelled", at(30, 10)), // called off: doesn't
    ];
    expect(summarizeToday(list, now)).toEqual({ total: 4, done: 2, onHold: 1 });
  });
});

describe("greetingFor", () => {
  const hour = (h: number) => new Date(2026, 8, 30, h, 0);
  it("follows the time of day", () => {
    expect(greetingFor(hour(5))).toBe("Magandang umaga");
    expect(greetingFor(hour(11))).toBe("Magandang tanghali");
    expect(greetingFor(hour(13))).toBe("Magandang hapon");
    expect(greetingFor(hour(18))).toBe("Magandang gabi");
    expect(greetingFor(hour(2))).toBe("Magandang gabi");
  });
});

describe("dayPhase", () => {
  // Wed 30 Sep 2026; rest day Sunday (0); shift 06:00-19:00, as Ate Marites.
  const shift = { shiftStart: "06:00:00", shiftEnd: "19:00:00", weeklyRestDay: 0 };
  const wed = (h: number, m = 0) => new Date(2026, 8, 30, h, m);

  it("tracks the shift through the day", () => {
    expect(dayPhase(wed(6), shift)).toBe("on_shift");
    expect(dayPhase(wed(12, 30), shift)).toBe("on_shift");
    expect(dayPhase(wed(19), shift)).toBe("after_shift");
  });

  it("treats the overnight window as night, not before the shift", () => {
    expect(dayPhase(wed(22), shift)).toBe("night");
    expect(dayPhase(wed(4), shift)).toBe("night");
  });

  it("knows a late start's morning is before the shift", () => {
    expect(dayPhase(wed(7), { ...shift, shiftStart: "09:00:00" })).toBe("before_shift");
  });

  it("puts the rest day first", () => {
    expect(dayPhase(new Date(2026, 9, 4, 10), shift)).toBe("rest_day"); // Sun 4 Oct
  });

  it("is an ordinary working day while HR is hidden", () => {
    hr.on = false;
    expect(dayPhase(new Date(2026, 9, 4, 10), shift)).toBe("on_shift");
    hr.on = true;
  });
});

describe("focusIndex", () => {
  const day = [t("done", at(30, 7), "a"), t("todo", at(30, 8), "b"), t("todo", at(30, 9), "c")];

  it("opens on pickFocus's task when she hasn't swiped", () => {
    expect(focusIndex(day, null)).toBe(1);
  });

  it("stays on the task she swiped to", () => {
    expect(focusIndex(day, "c")).toBe(2);
  });

  it("falls back to pickFocus once her chosen task is gone", () => {
    expect(focusIndex(day, "gone")).toBe(1);
  });

  it("is -1 with nothing to show", () => {
    expect(focusIndex([], null)).toBe(-1);
  });
});

describe("deckFor", () => {
  const open = [
    { ...t("todo", at(30, 8), "a"), afterHours: false },
    { ...t("in_progress", at(30, 9), "b"), afterHours: false },
    { ...t("todo", at(30, 21), "c"), afterHours: true },
  ];

  it("is every open task during her day", () => {
    expect(deckFor(open, false).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });

  it("keeps only started or off-hours tasks once her day is closed", () => {
    expect(deckFor(open, true).map((x) => x.id)).toEqual(["b", "c"]);
  });
});

describe("reopenedStatus", () => {
  it("puts a started task back in progress and an unstarted one back to do", () => {
    expect(reopenedStatus(true)).toBe("in_progress");
    expect(reopenedStatus(false)).toBe("todo");
  });
});
