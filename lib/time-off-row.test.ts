import { describe, expect, it } from "vitest";

import { nextUpcomingDecided, timeOffRow } from "./time-off-row";

const TODAY = "2026-12-03";

describe("timeOffRow, day off", () => {
  const dayOff = (over: Partial<Parameters<typeof timeOffRow>[0]> = {}) =>
    timeOffRow({ kind: "dayOff", restOwedHours: 0, today: TODAY, ...over });

  it("zero rest owed: nothing to request, grey and off", () => {
    expect(dayOff()).toMatchObject({
      statusKey: "pay.timeoffNothing",
      button: "off",
      chip: null,
    });
  });

  it("negative, NaN, Infinity and wrong types count as nothing", () => {
    for (const bad of [
      -5,
      -0.0001,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]) {
      expect([bad, dayOff({ restOwedHours: bad }).button]).toEqual([bad, "off"]);
    }
    for (const bad of [null, undefined, "3", {}, []]) {
      const r = dayOff({ restOwedHours: bad as unknown as number });
      expect([bad, r.button]).toEqual([bad, "off"]);
    }
  });

  it("less than one whole minute cannot be requested (the form needs minutes > 0)", () => {
    expect(dayOff({ restOwedHours: 0.5 / 60 }).button).toBe("off");
    expect(dayOff({ restOwedHours: 1 / 60 }).button).toBe("request");
    expect(dayOff({ restOwedHours: 1 / 60 }).statusParams).toEqual({ minutes: 1 });
  });

  it("fractional hours become whole minutes, rounded down", () => {
    const r = dayOff({ restOwedHours: 2.5 });
    expect(r).toMatchObject({ statusKey: "pay.timeoffCanAsk", button: "request" });
    expect(r.statusParams).toEqual({ minutes: 150 });
    expect(dayOff({ restOwedHours: 3.2 + 12 / 60 / 100 }).statusParams.minutes).toBe(192);
  });

  it("a huge balance is capped, never Infinity or NaN", () => {
    for (const huge of [1e12, Number.MAX_VALUE, Number.MAX_SAFE_INTEGER]) {
      const m = dayOff({ restOwedHours: huge }).statusParams.minutes as number;
      expect(Number.isFinite(m)).toBe(true);
      expect(m).toBeGreaterThan(0);
      expect(m).toBeLessThanOrEqual(99_999 * 60);
    }
  });

  it("a request waiting turns the button into a view and shows the Waiting chip", () => {
    expect(dayOff({ restOwedHours: 4, pending: 1 })).toMatchObject({
      statusKey: "pay.timeoffWaiting",
      button: "pending",
      chip: "waiting",
    });
    // waiting wins even when nothing is left to ask for
    expect(dayOff({ restOwedHours: 0, pending: 2 }).button).toBe("pending");
    expect(dayOff({ pending: true }).button).toBe("pending");
  });

  it("junk pending counts are ignored", () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, false, undefined]) {
      expect(dayOff({ restOwedHours: 1, pending: bad as number }).button).toBe("request");
    }
  });

  it("toConfirm is a leave thing: it never touches a day off row", () => {
    expect(dayOff({ restOwedHours: 1, toConfirm: 3 }).button).toBe("request");
  });

  it("a decided upcoming request shows its chip but the button still follows the balance", () => {
    const approved = dayOff({
      restOwedHours: 0,
      decided: { status: "approved", dates: "Dec 9" },
    });
    expect(approved).toMatchObject({
      statusKey: "pay.timeoffApproved",
      statusParams: { dates: "Dec 9" },
      chip: "approved",
      button: "off",
    });
    const declined = dayOff({
      restOwedHours: 2,
      decided: { status: "declined", dates: "Dec 9" },
    });
    expect(declined).toMatchObject({
      statusKey: "pay.timeoffDeclined",
      chip: "declined",
      button: "request",
    });
  });

  it("pending beats decided", () => {
    const r = dayOff({
      restOwedHours: 1,
      pending: 1,
      decided: { status: "approved", dates: "Dec 9" },
    });
    expect(r.chip).toBe("waiting");
  });
});

describe("timeOffRow, leave", () => {
  const leave = (over: Partial<Parameters<typeof timeOffRow>[0]> = {}) =>
    timeOffRow({ kind: "leave", today: TODAY, ...over });

  it("always askable by default (unpaid and in-kind leave need no SIL)", () => {
    expect(leave().button).toBe("request");
    expect(leave({ restOwedHours: 0 }).button).toBe("request");
    expect(leave({ restOwedHours: -3 }).button).toBe("request");
  });

  it("eligibility in the future says when it starts", () => {
    const r = leave({ eligibleFrom: "2026-12-04" }); // tomorrow
    expect(r).toMatchObject({
      statusKey: "pay.silStarts",
      statusParams: { date: "2026-12-04" },
      button: "request",
    });
    expect(leave({ eligibleFrom: "2027-08-27" }).statusKey).toBe("pay.silStarts");
  });

  it("eligibility today or in the past does not say 'starts' with a date that has gone", () => {
    expect(leave({ eligibleFrom: TODAY }).statusKey).toBe("pay.timeoffSilOpen");
    expect(leave({ eligibleFrom: "2020-01-01" }).statusKey).toBe("pay.timeoffSilOpen");
  });

  it("a year end means she is in her SIL year: show what is left", () => {
    const r = leave({ silYearEnd: "2027-03-01", silDays: 3, eligibleFrom: "2026-03-02" });
    expect(r).toMatchObject({
      statusKey: "pay.silLeft",
      statusParams: { days: 3, count: 3, date: "2027-03-01" },
    });
    // junk day counts become 0, never NaN
    expect(leave({ silYearEnd: "2027-03-01", silDays: Number.NaN }).statusParams).toMatchObject({
      days: 0,
      count: 0,
    });
    expect(leave({ silYearEnd: "2027-03-01", silDays: -2 }).statusParams.days).toBe(0);
  });

  it("missing, empty or invalid eligibility falls back to the one-year line", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "   ",
      "soon",
      "2026-13-01",
      "2026-02-30",
      "2026-1-5",
      "12/03/2026",
    ]) {
      const r = leave({ eligibleFrom: bad as string | null });
      expect([bad, r.statusKey]).toEqual([bad, "pay.angSilAyPagkataposNg"]);
    }
    expect(leave({ silYearEnd: "nope", silDays: 4 }).statusKey).toBe("pay.angSilAyPagkataposNg");
  });

  it("a valid date with an invalid or missing today still says when it starts (nothing to compare)", () => {
    for (const today of [null, undefined, "", "garbage"]) {
      const r = leave({ eligibleFrom: "2026-01-01", today: today as string | null });
      expect([today, r.statusKey]).toEqual([today, "pay.silStarts"]);
    }
  });

  it("leap day is a real date, 2027-02-29 is not", () => {
    expect(leave({ eligibleFrom: "2028-02-29" }).statusKey).toBe("pay.silStarts");
    expect(leave({ eligibleFrom: "2027-02-29" }).statusKey).toBe("pay.angSilAyPagkataposNg");
  });

  it("pending request: view button and Waiting chip, also when eligible", () => {
    const r = leave({ pending: 1, eligibleFrom: "2020-01-01" });
    expect(r).toMatchObject({
      statusKey: "pay.timeoffWaiting",
      button: "pending",
      chip: "waiting",
    });
  });

  it("something to confirm beats pending", () => {
    const r = leave({ pending: 1, toConfirm: 1 });
    expect(r).toMatchObject({
      statusKey: "pay.timeoffToConfirm",
      button: "pending",
      chip: "confirm",
    });
  });

  it("restOwedHours does not change a leave row", () => {
    expect(leave({ restOwedHours: 1e9 })).toEqual(leave({ restOwedHours: 0 }));
  });

  it("an approved upcoming leave shows its chip while she can still ask for more", () => {
    const r = leave({
      eligibleFrom: "2027-08-27",
      decided: { status: "approved", dates: "Dec 20 – Dec 22" },
    });
    expect(r).toMatchObject({
      chip: "approved",
      button: "request",
      statusKey: "pay.timeoffApproved",
    });
  });
});

describe("nextUpcomingDecided", () => {
  const rows = [
    { status: "approved", endDate: "2026-12-01", label: "past" },
    { status: "declined", endDate: "2026-12-20", label: "declined" },
    { status: "approved", endDate: "2026-12-10", label: "soon" },
    { status: "cancelled", endDate: "2026-12-30", label: "cancelled" },
    { status: "pending", endDate: "2026-12-31", label: "pending" },
  ];

  it("takes the next upcoming approved or declined one, ignoring past, cancelled and pending", () => {
    expect(nextUpcomingDecided(rows, TODAY)?.label).toBe("soon");
  });

  it("includes a request that ends today", () => {
    expect(
      nextUpcomingDecided([{ status: "approved", endDate: TODAY, label: "x" }], TODAY)?.label,
    ).toBe("x");
  });

  it("returns null for nothing, a bad today, or bad dates", () => {
    expect(nextUpcomingDecided([], TODAY)).toBeNull();
    expect(nextUpcomingDecided(rows, undefined)).toBeNull();
    expect(nextUpcomingDecided(rows, "garbage")).toBeNull();
    expect(
      nextUpcomingDecided([{ status: "approved", endDate: "soon", label: "x" }], TODAY),
    ).toBeNull();
  });
});
