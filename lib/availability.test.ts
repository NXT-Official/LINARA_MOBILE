import { describe, expect, it } from "vitest";

import {
  AVAILABLE_HOURS,
  OFF_AVAILABILITY,
  availabilityLineKey,
  availabilitySwitch,
  availabilityTap,
  deriveRosaStatus,
  shownSwitchValue,
  type ShiftWindow,
} from "./availability";

// Local-time instants so this holds in any time zone.
const shift: ShiftWindow = { shiftStart: "08:00:00", shiftEnd: "17:00:00", weeklyRestDay: 0 };
const twoPm = new Date(2026, 9, 2, 14, 0).getTime(); // Fri 2 Oct 2026
const dayOff = [{ restDate: "2026-10-02", startTime: "13:00:00", endTime: "17:00:00" }];

describe("deriveRosaStatus with a day off", () => {
  it("is off mid-shift during an approved day off, and says why", () => {
    expect(deriveRosaStatus(twoPm, shift, OFF_AVAILABILITY, dayOff)).toMatchObject({
      status: "off",
      timeOff: true,
    });
    expect(deriveRosaStatus(twoPm, shift, OFF_AVAILABILITY).status).toBe("on_shift");
  });

  it("lets her own Available opt-in win, without calling it on shift", () => {
    const manual = { manual: "available" as const, availableUntil: twoPm + 60 * 60_000 };
    expect(deriveRosaStatus(twoPm, shift, manual, dayOff).status).toBe("available");
  });
});

describe("availabilitySwitch", () => {
  const now = new Date(2026, 9, 2, 18, 0).getTime();
  const base = { until: null, now, busy: false, quiet: false } as const;
  const HOUR = 60 * 60_000;

  it("on shift: shown on and locked, with the on-shift hint, no end time", () => {
    const v = availabilitySwitch({ ...base, status: "on_shift" });
    expect(v).toMatchObject({ value: true, disabled: true, hintKey: "today.availableOnShiftHint" });
    expect(v.untilLabelInput).toBeNull();
  });

  it("on shift stays locked and on while busy or in quiet hours", () => {
    expect(availabilitySwitch({ ...base, status: "on_shift", busy: true })).toMatchObject({
      value: true,
      disabled: true,
    });
    expect(availabilitySwitch({ ...base, status: "on_shift", quiet: true })).toMatchObject({
      value: true,
      disabled: true,
    });
  });

  it("off shift and off: switch is off, free to turn on, no end time, no hint", () => {
    const v = availabilitySwitch({ ...base, status: "off" });
    expect(v).toEqual({
      value: false,
      disabled: false,
      busy: false,
      hintKey: null,
      noteKey: null,
      untilLabelInput: null,
    });
  });

  it("off shift and available until later: on, free to turn off, shows when it ends", () => {
    const v = availabilitySwitch({ ...base, status: "available", until: now + 2 * HOUR });
    expect(v).toMatchObject({ value: true, disabled: false, hintKey: null });
    expect(v.untilLabelInput).toBe(now + 2 * HOUR);
  });

  it("an until in the past is off, and says nothing about an end time", () => {
    const v = availabilitySwitch({ ...base, status: "available", until: now - 1 });
    expect(v.value).toBe(false);
    expect(v.untilLabelInput).toBeNull();
  });

  it("an until exactly now has ended (same rule as deriveRosaStatus)", () => {
    const v = availabilitySwitch({ ...base, status: "available", until: now });
    expect(v.value).toBe(false);
    expect(v.untilLabelInput).toBeNull();
    expect(
      deriveRosaStatus(now, shift, { manual: "available", availableUntil: now }).status,
    ).not.toBe("available");
  });

  it("one millisecond before the end is still on", () => {
    const v = availabilitySwitch({ ...base, status: "available", until: now + 1 });
    expect(v.value).toBe(true);
  });

  it("missing or invalid dates never turn it on", () => {
    for (const until of [null, undefined, Number.NaN, Infinity, -Infinity, "soon", {}, 0, -5]) {
      const v = availabilitySwitch({ ...base, status: "available", until: until as never });
      expect([String(until), v.value, v.untilLabelInput]).toEqual([String(until), false, null]);
    }
  });

  it("a junk now cannot turn it on either", () => {
    for (const bad of [Number.NaN, Infinity, undefined]) {
      const v = availabilitySwitch({
        status: "available",
        until: now + HOUR,
        now: bad as never,
        busy: false,
      });
      expect([String(bad), v.value]).toEqual([String(bad), false]);
    }
  });

  it("an unknown status is off", () => {
    expect(availabilitySwitch({ ...base, status: "weird" as never }).value).toBe(false);
    expect(availabilitySwitch({ ...base, status: undefined as never }).value).toBe(false);
  });

  it("quiet hours: off, still tappable (the tap is refused), with the existing message", () => {
    const v = availabilitySwitch({ ...base, status: "off", quiet: true });
    expect(v).toMatchObject({
      value: false,
      disabled: false,
      noteKey: "today.hindiPuwedengMagAvailableSa",
    });
  });

  it("an approved day off shows its message", () => {
    expect(availabilitySwitch({ ...base, status: "off", timeOff: true }).noteKey).toBe(
      "today.dayOffMoNgayonAprobado",
    );
  });

  it("quiet hours win over the day-off message, so only one line shows", () => {
    expect(availabilitySwitch({ ...base, status: "off", quiet: true, timeOff: true }).noteKey).toBe(
      "today.hindiPuwedengMagAvailableSa",
    );
  });

  it("busy keeps the value but is reported, so the switch can show it", () => {
    const v = availabilitySwitch({
      ...base,
      status: "available",
      until: now + HOUR,
      busy: true,
    });
    expect(v).toMatchObject({ value: true, busy: true });
  });
});

describe("availabilityLineKey (the visible line under the question)", () => {
  const now = new Date(2026, 9, 2, 18, 0).getTime();
  const base = { until: null, now, busy: false, quiet: false } as const;

  it('on shift: says why the switch is on and locked, not "turn on" (phone QA 2026-12-04)', () => {
    const v = availabilitySwitch({ ...base, status: "on_shift" });
    expect(availabilityLineKey(v)).toBe("today.availableOnShiftHint");
  });

  it("on shift while busy or in quiet hours: still the on-shift line", () => {
    const v = availabilitySwitch({ ...base, status: "on_shift", busy: true, quiet: true });
    expect(availabilityLineKey(v)).toBe("today.availableOnShiftHint");
  });

  it("off shift, on or off, quiet or day off: the turn-on line", () => {
    for (const status of ["off", "available"] as const) {
      for (const quiet of [false, true]) {
        const v = availabilitySwitch({
          ...base,
          status,
          until: now + 60_000,
          quiet,
          timeOff: !quiet,
        });
        expect(availabilityLineKey(v)).toBe("today.availableHint");
      }
    }
  });
});

describe("shownSwitchValue (optimistic flip)", () => {
  const off = availabilitySwitch({ status: "off", until: null, now: 1, busy: false });
  const on = availabilitySwitch({ status: "available", until: 10, now: 1, busy: false });
  const shiftOn = availabilitySwitch({ status: "on_shift", until: null, now: 1, busy: false });

  it("follows the server when nothing is pending", () => {
    expect(shownSwitchValue(off, null)).toBe(false);
    expect(shownSwitchValue(on, null)).toBe(true);
  });

  it("shows the pending choice at once", () => {
    expect(shownSwitchValue(off, true)).toBe(true);
    expect(shownSwitchValue(on, false)).toBe(false);
  });

  it("on shift is always on, whatever is pending", () => {
    expect(shownSwitchValue(shiftOn, false)).toBe(true);
    expect(shownSwitchValue(shiftOn, null)).toBe(true);
  });
});

describe("availabilityTap", () => {
  const ok = {
    value: false,
    next: true,
    onShift: false,
    quiet: false,
    busy: false,
    hasHelper: true,
  };

  it("off to on turns on for the two hours; on to off turns off", () => {
    expect(availabilityTap(ok)).toBe("on");
    expect(availabilityTap({ ...ok, value: true, next: false })).toBe("off");
    expect(AVAILABLE_HOURS).toBe(2);
  });

  it("a second tap while a change is saving does nothing", () => {
    expect(availabilityTap({ ...ok, busy: true })).toBe("ignore");
    expect(availabilityTap({ ...ok, busy: true, value: true, next: false })).toBe("ignore");
  });

  it("on shift it does nothing, either way", () => {
    expect(availabilityTap({ ...ok, onShift: true })).toBe("ignore");
    expect(availabilityTap({ ...ok, onShift: true, value: true, next: false })).toBe("ignore");
  });

  it("quiet hours refuse turning on, but allow turning off", () => {
    expect(availabilityTap({ ...ok, quiet: true })).toBe("refuse_quiet");
    expect(availabilityTap({ ...ok, quiet: true, value: true, next: false })).toBe("off");
  });

  it("without her profile it does nothing (no write to an empty id)", () => {
    expect(availabilityTap({ ...ok, hasHelper: false })).toBe("ignore");
  });

  it("asking for what it already is does nothing", () => {
    expect(availabilityTap({ ...ok, value: true, next: true })).toBe("ignore");
    expect(availabilityTap({ ...ok, value: false, next: false })).toBe("ignore");
  });

  it("busy beats quiet: nothing is shown twice", () => {
    expect(availabilityTap({ ...ok, quiet: true, busy: true })).toBe("ignore");
  });
});
