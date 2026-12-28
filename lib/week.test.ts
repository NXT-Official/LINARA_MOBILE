import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildDays,
  buildWeek,
  civilDateIn,
  civilTimeIn,
  dayRowKind,
  householdToday,
  mondayFirst,
  monthFromOffset,
  monthRange,
  startOfWeek,
  weekStartFromOffset,
} from "./week";

// Rest days show and count only while HR does (hr-section.ts). ON keeps that
// behaviour tested; the "HR hidden" tests turn it off.
const hr = vi.hoisted(() => ({ on: true }));
vi.mock("./hr-section", () => ({
  get HR_SECTION_ENABLED() {
    return hr.on;
  },
  isWeeklyRestDay: (date: Date, day: number) => hr.on && date.getDay() === day,
}));

// Local-time instants so this holds in any time zone.
const at = (d: number, h: number) => new Date(2026, 8, d, h, 0).toISOString();
const now = new Date(2026, 8, 30, 22, 0); // Wed 30 Sep 2026, 10 PM

const t = (id: string, scheduledStart: string) => ({
  id,
  title: id,
  status: "todo" as const,
  scheduledStart,
});

describe("buildWeek", () => {
  const week = buildWeek(now, 0, [
    t("pack", at(32, 20)), // Fri 2 Oct, 8 PM
    t("bottle", at(30, 18)), // today, earlier this evening
    t("laundry", at(32, 8)), // Fri 2 Oct, 8 AM
    t("far", at(37, 9)), // Wed 7 Oct: outside the 7 days
  ]);

  it("covers seven days starting today, labelled in Filipino", () => {
    expect(week).toHaveLength(7);
    expect(week[0]).toMatchObject({ label: "Miyerkules, Set 30", isToday: true });
    expect(week[1].label).toBe("Huwebes, Okt 1");
    expect(week[6].label).toBe("Martes, Okt 6");
  });

  it("marks the rest day", () => {
    expect(week.filter((d) => d.isRestDay).map((d) => d.label)).toEqual(["Linggo, Okt 4"]);
  });

  it("puts each ticket on its day, in time order, and drops ones past the week", () => {
    expect(week[0].tickets.map((x) => x.id)).toEqual(["bottle"]);
    expect(week[2].tickets.map((x) => x.id)).toEqual(["laundry", "pack"]);
    expect(week.flatMap((d) => d.tickets).map((x) => x.id)).not.toContain("far");
  });
});

describe("buildDays", () => {
  const off = (id: string, restDate: string, status: "approved" | "pending" | "declined") => ({
    id,
    restDate,
    startTime: "13:00:00",
    endTime: "17:00:00",
    status,
  });

  it("puts approved and waiting days off on their day, never declined ones", () => {
    const week = buildWeek(
      now,
      0,
      [],
      [
        off("a", "2026-10-02", "approved"),
        off("p", "2026-10-02", "pending"),
        off("d", "2026-10-03", "declined"),
      ],
    );
    expect(week[2].timeOff.map((o) => o.id)).toEqual(["a", "p"]);
    expect(week[3].timeOff).toEqual([]);
  });

  it("pages to any start and marks days already gone", () => {
    const days = buildDays(new Date(2026, 8, 28), 7, now, 0, []);
    expect(days[0].label).toBe("Lunes, Set 28");
    expect(days.map((d) => d.isPast)).toEqual([true, true, false, false, false, false, false]);
    expect(days[2].isToday).toBe(true);
  });
});

describe("monthRange", () => {
  it("runs Monday before the 1st to Sunday after the last day", () => {
    const { start, count } = monthRange(2026, 9); // October 2026: Thu 1 to Sat 31
    // Changed from the Sunday-first assertion (Sep 27): the week now starts on Monday.
    expect(start.toDateString()).toBe(new Date(2026, 8, 28).toDateString());
    expect(count).toBe(35);
  });
});

describe("leave on the week", () => {
  it("shows live leave on every day it covers", () => {
    const leave = [
      {
        id: "sil",
        kind: "sil" as const,
        startDate: "2026-10-01",
        endDate: "2026-10-02",
        status: "approved" as const,
      },
      {
        id: "no",
        kind: "unpaid" as const,
        startDate: "2026-10-01",
        endDate: "2026-10-01",
        status: "declined" as const,
      },
    ];
    const week = buildWeek(now, 0, [], [], leave);
    expect(week[0].leave).toEqual([]);
    expect(week[1].leave.map((l) => l.id)).toEqual(["sil"]);
    expect(week[2].leave.map((l) => l.id)).toEqual(["sil"]);
    expect(week[3].leave).toEqual([]);
  });
});

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");

describe("Monday-first months", () => {
  const cases: [string, number, number, string, number][] = [
    // label, year, month (0-11), expected grid start, expected day count
    ["starts on a Monday (Jun 2026)", 2026, 5, "2026-6-1", 35], // Mon 1 .. Tue 30 -> Sun Jul 5
    ["starts on a Sunday (Feb 2026)", 2026, 1, "2026-1-26", 35], // Sun 1: six blanks before
    ["Feb non-leap on a Monday (Feb 2027)", 2027, 1, "2027-2-1", 28], // exactly 4 rows
    ["Feb leap (Feb 2028)", 2028, 1, "2028-1-31", 35], // Tue 1 .. Tue 29
    ["December into January (Dec 2026)", 2026, 11, "2026-11-30", 35], // Tue 1 .. Thu 31 -> Sun Jan 3
    ["January containing the year turn (Jan 2027)", 2027, 0, "2026-12-28", 35], // Fri 1 .. Sun 31
    ["six rows (Aug 2026)", 2026, 7, "2026-7-27", 42], // Sat 1 .. Mon 31 -> Sun Sep 6
    ["six rows, Sunday start 31 days (Mar 2026)", 2026, 2, "2026-2-23", 42],
  ];
  it.each(cases)("%s", (_label, year, month, start, count) => {
    const r = monthRange(year, month);
    expect(ymd(r.start)).toBe(start);
    expect(r.count).toBe(count);
    expect(r.start.getDay()).toBe(1); // always Monday
    expect(r.count % 7).toBe(0); // always whole weeks
    const last = addDaysLocal(r.start, r.count - 1);
    expect(last.getDay()).toBe(0); // always ends on Sunday
    // covers the whole month
    expect(r.start.getTime()).toBeLessThanOrEqual(new Date(year, month, 1).getTime());
    expect(last.getTime()).toBeGreaterThanOrEqual(new Date(year, month + 1, 0).getTime());
  });

  it("every month for 30 years is whole Monday-to-Sunday weeks", () => {
    for (let y = 2000; y < 2030; y++) {
      for (let m = 0; m < 12; m++) {
        const r = monthRange(y, m);
        expect(r.start.getDay()).toBe(1);
        expect(r.count % 7).toBe(0);
        expect(r.count).toBeGreaterThanOrEqual(28);
        expect(r.count).toBeLessThanOrEqual(42);
      }
    }
  });
});

function addDaysLocal(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

describe("startOfWeek and mondayFirst", () => {
  it("is the Monday on or before, for each weekday", () => {
    // Mon 30 Nov 2026 .. Sun 6 Dec 2026
    for (let i = 0; i < 7; i++)
      expect(ymd(startOfWeek(new Date(2026, 10, 30 + i, 15, 30)))).toBe("2026-11-30");
    expect(ymd(startOfWeek(new Date(2026, 11, 7)))).toBe("2026-12-7");
  });
  it("the week containing 1 January crosses the year", () => {
    expect(ymd(startOfWeek(new Date(2027, 0, 1)))).toBe("2026-12-28"); // Fri
    expect(ymd(startOfWeek(new Date(2023, 0, 1)))).toBe("2022-12-26"); // Sun
    expect(ymd(startOfWeek(new Date(2024, 0, 1)))).toBe("2024-1-1"); // Mon
  });
  it("returns local midnight and does not mutate its input", () => {
    const d = new Date(2026, 10, 18, 23, 59);
    const s = startOfWeek(d);
    expect([s.getHours(), s.getMinutes()]).toEqual([0, 0]);
    expect(d.getHours()).toBe(23);
  });
  it("mondayFirst rotates a Sunday-first list and leaves other lengths alone", () => {
    expect(mondayFirst(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"])).toEqual([
      "Mo",
      "Tu",
      "We",
      "Th",
      "Fr",
      "Sa",
      "Su",
    ]);
    expect(mondayFirst([])).toEqual([]);
    expect(mondayFirst(["a", "b"])).toEqual(["a", "b"]);
  });
});

describe("paging offsets", () => {
  it("moves by whole weeks from this week's Monday, across a year end", () => {
    const today = new Date(2026, 11, 30); // Wed
    expect(ymd(weekStartFromOffset(today, 0))).toBe("2026-12-28");
    expect(ymd(weekStartFromOffset(today, 1))).toBe("2027-1-4");
    expect(ymd(weekStartFromOffset(today, -53))).toBe("2025-12-22");
    expect(weekStartFromOffset(today, 1e6).getTime()).toBeGreaterThan(today.getTime());
  });
  it("moves by months across December and January, and never lands on an overflowed day", () => {
    const today = new Date(2026, 11, 31);
    expect(monthFromOffset(today, 0)).toEqual({ year: 2026, month: 11 });
    expect(monthFromOffset(today, 1)).toEqual({ year: 2027, month: 0 });
    expect(monthFromOffset(today, -12)).toEqual({ year: 2025, month: 11 });
    expect(monthFromOffset(new Date(2026, 0, 31), 1)).toEqual({ year: 2026, month: 1 });
    expect(monthFromOffset(new Date(2026, 0, 31), -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe("the household clock decides the day", () => {
  // V8 keeps the last TZ it saw after an unstub, so put the original zone back
  // explicitly or later tests would run in the zone this one ended on.
  afterEach(() => {
    vi.stubEnv("TZ", DEVICE_ZONE);
    new Date(0).getTimezoneOffset();
    vi.unstubAllEnvs();
  });
  // 2026-11-17 17:30 UTC = 18 Nov 01:30 in Manila (UTC+8), 17 Nov 09:30 in Los Angeles.
  const instant = new Date(Date.UTC(2026, 10, 17, 17, 30));

  it.each(["UTC", "America/Los_Angeles", "Asia/Manila", "Pacific/Kiritimati"])(
    "civilDateIn gives the household day whatever the device zone (%s)",
    (device) => {
      vi.stubEnv("TZ", device);
      expect(civilDateIn(instant, "Asia/Manila")).toEqual({ year: 2026, month: 10, day: 18 });
      expect(civilDateIn(instant, "America/Los_Angeles")).toEqual({
        year: 2026,
        month: 10,
        day: 17,
      });
      expect(ymd(householdToday(instant, "Asia/Manila"))).toBe("2026-11-18");
      expect(householdToday(instant, "Asia/Manila").getHours()).toBe(0);
    },
  );

  it("falls back to the device day for a missing or junk zone, never throws", () => {
    vi.stubEnv("TZ", "UTC");
    for (const tz of [undefined, null, "", "Mars/Olympus", "  "]) {
      expect(civilDateIn(instant, tz)).toEqual({ year: 2026, month: 10, day: 17 });
    }
    expect(civilDateIn(Number.NaN, "Asia/Manila")).toBeNull();
    expect(civilDateIn(new Date("nope"), undefined)).toBeNull();
  });

  it("civilTimeIn gives the household wall clock, midnight as 0 not 24", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    expect(civilTimeIn(instant, "Asia/Manila")).toEqual({ hour: 1, minute: 30 });
    const midnight = new Date(Date.UTC(2026, 10, 17, 16, 0)); // 00:00 18 Nov Manila
    expect(civilTimeIn(midnight, "Asia/Manila")).toEqual({ hour: 0, minute: 0 });
    expect(civilTimeIn(Number.NaN, "Asia/Manila")).toBeNull();
  });

  it("buildDays marks today and buckets tasks by household day, not device day", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    const start = new Date(2026, 10, 16); // Mon 16 Nov
    const tz = "Asia/Manila";
    // 07:00 Manila Wed 18 Nov = 23:00 UTC 17 Nov = 15:00 LA Tue 17 Nov (device would say Tuesday)
    const wed7 = t("wed7", new Date(Date.UTC(2026, 10, 17, 23, 0)).toISOString());
    const days = buildDays(start, 7, instant, 0, [wed7], [], [], tz);
    expect(days.find((d) => d.isToday)?.label).toBe("Miyerkules, Nob 18");
    expect(days[2].tickets.map((x) => x.id)).toEqual(["wed7"]); // Wed
    expect(days[1].tickets).toEqual([]); // Tue (device day)
    expect(days.map((d) => d.isPast)).toEqual([true, true, false, false, false, false, false]);
    // Without a household zone it is the device that decides (unchanged behaviour).
    const dev = buildDays(start, 7, instant, 0, [wed7]);
    expect(dev.find((d) => d.isToday)?.label).toBe("Martes, Nob 17");
    expect(dev[1].tickets.map((x) => x.id)).toEqual(["wed7"]);
  });

  it("ignores a ticket with an unreadable time instead of throwing", () => {
    const days = buildDays(
      new Date(2026, 10, 16),
      7,
      instant,
      0,
      [t("bad", "not a date")],
      [],
      [],
      "Asia/Manila",
    );
    expect(days.flatMap((d) => d.tickets)).toEqual([]);
  });
});

describe("rest day on a Monday-first week", () => {
  const monday = new Date(2026, 10, 16); // Mon 16 Nov 2026
  it.each([0, 1, 2, 3, 4, 5, 6])("rest day %i lands on exactly one day of the week", (rest) => {
    const days = buildDays(monday, 7, new Date(2026, 10, 18, 9), rest, []);
    const flagged = days.filter((d) => d.isRestDay);
    expect(flagged).toHaveLength(1);
    expect(flagged[0].date.getDay()).toBe(rest);
  });
  it.each([-1, 7, 99, Number.NaN])("no rest day flagged for %s", (rest) => {
    const days = buildDays(monday, 7, new Date(2026, 10, 18, 9), rest, []);
    expect(days.some((d) => d.isRestDay)).toBe(false);
  });
  it("tolerates a missing rest day (null from the server)", () => {
    const days = buildDays(monday, 7, new Date(2026, 10, 18, 9), null as unknown as number, []);
    expect(days.some((d) => d.isRestDay)).toBe(false);
  });
  it("flags no day while HR is hidden", () => {
    hr.on = false;
    const days = buildDays(monday, 7, new Date(2026, 10, 22, 9), 0, []);
    expect(days.some((d) => d.isRestDay)).toBe(false);
    expect(dayRowKind(days[6])).toBe("today");
    hr.on = true;
  });
  it("today can be the rest day: both flags are set", () => {
    const days = buildDays(monday, 7, new Date(2026, 10, 22, 9), 0, []); // Sun 22 Nov
    const sunday = days[6];
    expect(sunday).toMatchObject({ isToday: true, isRestDay: true });
    expect(dayRowKind(sunday)).toBe("rest");
  });
});

describe("dayRowKind", () => {
  const base = { isToday: false, isRestDay: false, timeOff: [], leave: [] };
  const off = (status: "approved" | "pending" | "declined") => ({
    id: "o",
    restDate: "2026-11-17",
    startTime: "13:00:00",
    endTime: "17:00:00",
    status,
  });
  const leave = (status: "approved" | "pending") => ({
    id: "l",
    kind: "sil" as const,
    startDate: "2026-11-17",
    endDate: "2026-11-17",
    status,
  });
  it("plain, today, rest, off", () => {
    expect(dayRowKind(base)).toBe("plain");
    expect(dayRowKind({ ...base, isToday: true })).toBe("today");
    expect(dayRowKind({ ...base, isRestDay: true })).toBe("rest");
    expect(dayRowKind({ ...base, timeOff: [off("approved")] })).toBe("off");
    expect(dayRowKind({ ...base, leave: [leave("approved")] })).toBe("off");
  });
  it("rest beats off and today; off beats today; waiting requests stay plain", () => {
    expect(dayRowKind({ ...base, isToday: true, isRestDay: true })).toBe("rest");
    expect(dayRowKind({ ...base, isRestDay: true, leave: [leave("approved")] })).toBe("rest");
    expect(dayRowKind({ ...base, isToday: true, leave: [leave("approved")] })).toBe("off");
    expect(dayRowKind({ ...base, timeOff: [off("pending")], leave: [leave("pending")] })).toBe(
      "plain",
    );
    expect(dayRowKind({ ...base, isToday: true, timeOff: [off("pending")] })).toBe("today");
  });
});
