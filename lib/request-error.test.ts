import { describe, expect, it } from "vitest";

import { tr, translate } from "./i18n/instance";
import { offlineSendText, payoutSaveErrorMessage, requestErrorMessage } from "./request-error";

describe("requestErrorMessage", () => {
  it("offline says nothing was sent (QA LM-16)", () => {
    expect(requestErrorMessage(null, true)).toBe(offlineSendText());
    expect(requestErrorMessage("anything", true)).toBe(offlineSendText());
  });

  it("a network failure reads as offline, never the raw error", () => {
    for (const raw of [
      "TypeError: Network request failed",
      "fetch failed: java.net.UnknownHostException",
      "Failed to fetch",
      "Request timed out",
    ]) {
      expect(requestErrorMessage(raw, false)).toBe(offlineSendText());
    }
  });

  it("an empty or unknown error is a plain Taglish retry, never English from the server", () => {
    expect(requestErrorMessage("", false)).toBe("Hindi naipadala. Subukan ulit mamaya.");
    expect(requestErrorMessage(undefined, false)).toBe("Hindi naipadala. Subukan ulit mamaya.");
    expect(
      requestErrorMessage('new row violates row-level security policy for table "vales"', false),
    ).toBe("Hindi naipadala. Subukan ulit mamaya.");
  });
});

describe("leave refusals in Taglish (QA F-LM-003)", () => {
  it("rest owed, SIL and dates read in her words", () => {
    expect(
      requestErrorMessage(
        "Not enough rest owed: 0 minutes available, 0 already requested, 780 more asked for",
        false,
      ),
    ).toMatch(/^Kulang ang rest owed mo/);
    expect(
      requestErrorMessage(
        "Not enough service incentive leave: 0 days left this service year, 1 asked for",
        false,
      ),
    ).toBe("Kulang na ang SIL mo para sa mga araw na ito.");
    expect(requestErrorMessage("That date has already passed (today is 2026-10-20)", false)).toBe(
      "Lumipas na ang petsang iyon. Pumili ng ibang araw.",
    );
    expect(
      requestErrorMessage(
        "That overlaps approved leave (sil) from 2026-10-21 to 2026-10-22",
        false,
      ),
    ).toBe("May leave ka na sa mga araw na iyon.");
  });

  it("no English sentence from add-leave.sql reaches her", () => {
    for (const raw of [
      "One request can cover at most 90 days",
      "Those dates are all rest days, so there is nothing to take",
      "That leave has already started, so it can't be cancelled",
      "That request was already declined",
      "Her shift hours are not set, so a day off in kind can't be counted",
    ]) {
      expect(requestErrorMessage(raw, false)).not.toMatch(/\b(the|that|those|can't|is)\b/i);
    }
  });
});

describe("pay and HR hold (QA 2026-12-02 F-01)", () => {
  const RAW =
    "Pay and HR features are temporarily disabled while we make sure they follow the law.";

  it("the database's English sentence is shown translated, never raw", () => {
    const shown = payoutSaveErrorMessage(RAW);
    expect(shown).toBe(tr("requestError.payHrHold"));
    expect(shown).not.toMatch(/temporarily disabled|follow the law/i);
    expect(requestErrorMessage(RAW, false)).toBe(tr("requestError.payHrHold"));
  });

  it("matches however the client wraps it", () => {
    for (const raw of [
      RAW.toUpperCase(),
      `  ${RAW}  `,
      `Error: ${RAW}`,
      `${RAW} (P0001)`,
      "pay and hr features are temporarily disabled",
    ]) {
      expect([raw, payoutSaveErrorMessage(raw)]).toEqual([raw, tr("requestError.payHrHold")]);
    }
  });

  it("a network failure is the offline sentence, an empty one a plain retry", () => {
    expect(payoutSaveErrorMessage("TypeError: Network request failed")).toBe(offlineSendText());
    expect(payoutSaveErrorMessage("")).toBe(tr("requestError.notSent"));
    expect(payoutSaveErrorMessage(null)).toBe(tr("requestError.notSent"));
  });

  it("an unknown refusal is never shown raw: a plain, translated 'couldn't save'", () => {
    for (const raw of [
      'new row violates row-level security policy for table "payout_accounts"',
      "permission denied for table payout_accounts",
      "duplicate key value violates unique constraint",
      "JWT expired",
      "Not signed in",
    ]) {
      const shown = payoutSaveErrorMessage(raw);
      expect([raw, shown]).toEqual([raw, tr("requestError.saveFailed")]);
      expect(shown).not.toMatch(/row-level|denied|duplicate|jwt|signed in/i);
    }
  });

  it("a server statement timeout is not 'no internet'", () => {
    const raw = "canceling statement due to statement timeout";
    expect(payoutSaveErrorMessage(raw)).toBe(tr("requestError.saveFailed"));
    expect(payoutSaveErrorMessage(raw)).not.toBe(offlineSendText());
    expect(requestErrorMessage(raw, false)).not.toBe(offlineSendText());
    // a real client-side timeout still is
    expect(payoutSaveErrorMessage("Request timed out")).toBe(offlineSendText());
  });

  it("has the 'couldn't save' sentence in every language", () => {
    for (const locale of ["tl", "en", "es", "zh-CN", "ja"] as const) {
      expect(translate(locale, "requestError.saveFailed").length).toBeGreaterThan(5);
    }
  });

  it("her own number check (already in her language) passes through", () => {
    const own = tr("serviceError.mobileNumber");
    expect(payoutSaveErrorMessage(own)).toBe(own);
  });

  it("says in every language that it is a hold, in that language", () => {
    for (const locale of ["tl", "en", "es", "zh-CN", "ja"] as const) {
      expect(translate(locale, "requestError.payHrHold").length).toBeGreaterThan(10);
    }
    expect(translate("tl", "requestError.payHrHold")).toMatch(/naka-hold/);
  });
});

describe("a vale amount the database refuses", () => {
  const SAID = translate("en", "pay.valeTooLarge", { max: "₱100,000" });

  it("explains the limit in the helper's words, not the generic not-sent", () => {
    expect(SAID).toBe("The most you can request is ₱100,000.");
    for (const raw of [
      'new row for relation "vales" violates check constraint "vales_amount_range"',
      'ERROR: new row for relation "vales" violates check constraint "vales_amount_range" (23514)',
    ]) {
      const shown = requestErrorMessage(raw, false);
      expect([raw, shown]).toEqual([raw, tr("pay.valeTooLarge", { max: "₱100,000" })]);
      expect(shown).not.toBe(tr("requestError.notSent"));
    }
  });

  it("offline still wins, and unrelated refusals stay generic", () => {
    expect(requestErrorMessage('violates check constraint "vales_amount_range"', true)).toBe(
      offlineSendText(),
    );
    for (const raw of [
      "duplicate key value violates unique constraint",
      "23514",
      'new row for relation "vales" violates check constraint "vales_status_check"',
    ]) {
      expect([raw, requestErrorMessage(raw, false)]).toEqual([raw, tr("requestError.notSent")]);
    }
  });
});
