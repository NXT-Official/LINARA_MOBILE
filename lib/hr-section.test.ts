import { describe, expect, it } from "vitest";

import auth from "../locales/en/auth.json";
import today from "../locales/en/today.json";
import week from "../locales/en/week.json";

import { HR_SECTION_ENABLED } from "./hr-section";

/** Copy a member can still reach while HR is hidden, by file and key path. */
const HIDDEN_WITH_HR =
  /^(review\.wage|flag\.wage|flag\.categories\.wage|.*\.wage|tabs\.(pay|record)|week\.(nakaLeave|hinilingNaLeave)|.*(tipPay|accentPay|accentRecord|tipRecord))$/;

function strings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  return Object.entries(node as object).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
}

describe("HR is hidden in the member app", () => {
  it("is switched off, the same as the web app's switch", () => {
    expect(HR_SECTION_ENABLED).toBe(false);
  });

  it("leaves no pay or leave wording on the sign-up, Today and My week screens", () => {
    for (const [file, copy] of Object.entries({ auth, today, week })) {
      const left = strings(copy)
        .filter(([key]) => !HIDDEN_WITH_HR.test(key))
        .filter(([, text]) =>
          /₱|\bwage|\bpay(day|slip)?\b|\bpaid\b|rest owed|on leave|leave request|time off/i.test(
            text,
          ),
        );
      expect(left, file).toEqual([]);
    }
  });
});
