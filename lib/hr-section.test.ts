import { describe, expect, it } from "vitest";

import auth from "../locales/en/auth.json";
import today from "../locales/en/today.json";
import week from "../locales/en/week.json";

import { deriveRosaStatus } from "./availability";
import { HR_SECTION_ENABLED, isWeeklyRestDay } from "./hr-section";

/** Copy a member can still reach while HR is hidden, by file and key path. */
const HIDDEN_WITH_HR =
  /^(review\.wage|flag\.wage|flag\.categories\.wage|.*\.wage|tabs\.(pay|record)|(review|flag|close)\.restDay|restDayChip|.*\.(restDay|restDayChip|restDay2|restDayMoPahinga)|week\.(nakaLeave|hinilingNaLeave)|.*(tipPay|accentPay|accentRecord|tipRecord))$/;

function strings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  return Object.entries(node as object).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
}

describe("HR is hidden in the member app", () => {
  it("is switched off, the same as the web app's switch", () => {
    expect(HR_SECTION_ENABLED).toBe(false);
  });

  it("counts no rest day: a Sunday is an ordinary shift day", () => {
    const sunday = new Date(2026, 9, 4, 10); // Sun 4 Oct 2026, 10 AM
    expect(isWeeklyRestDay(sunday, 0)).toBe(false);
    const status = deriveRosaStatus(
      sunday.getTime(),
      { shiftStart: "08:00:00", shiftEnd: "17:00:00", weeklyRestDay: 0 },
      { manual: "off", availableUntil: null } as never,
    );
    expect(status).toMatchObject({ status: "on_shift", restDay: false });
  });

  it("leaves no pay or leave wording on the sign-up, Today and My week screens", () => {
    for (const [file, copy] of Object.entries({ auth, today, week })) {
      const left = strings(copy)
        .filter(([key]) => !HIDDEN_WITH_HR.test(key))
        .filter(([, text]) =>
          /₱|\bwage|\bpay(day|slip)?\b|\bpaid\b|rest owed|on leave|leave request|time off|rest day/i.test(
            text,
          ),
        );
      expect(left, file).toEqual([]);
    }
  });
});
