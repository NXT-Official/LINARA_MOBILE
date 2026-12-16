import { describe, expect, it } from "vitest";

import { LOCALES } from "./locales";
import { RESOURCES } from "./resources";

/** "area.key" -> text, for every leaf of a nested catalog. */
function flatten(node: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

const ALL = LOCALES.map((l) => l.code);
const MESSAGES = Object.fromEntries(
  ALL.map((c) => [c, flatten(RESOURCES[c].translation)]),
) as Record<(typeof ALL)[number], Record<string, string>>;
const PLACEHOLDER = /\{\w+\}/g;
const EXAMPLE_EMAIL = /\S+@\S+\.\w+/g;
const bare = (text: string) => text.replace(PLACEHOLDER, "").replace(EXAMPLE_EMAIL, "");

/** Keys the 2026-12-02 device-QA fixes added or reworded. Each must exist, filled, in all five. */
const TOUCHED = [
  "requestError.payHrHold",
  "record.flagNeedsReason",
  "pantry.priceNegative",
  "pantry.priceInvalid",
  "welcome.codeLength",
  "record.kailanganCharactersAngInviteCode",
  "forgot.invalidEmail",
  "review.notFound",
  "serviceError.unreachable",
];

/** The invite-code step's own sentences, on the sign-up screen and on Record ko. */
const INVITE_CODE_STRINGS = [
  "welcome.subtitle",
  "welcome.codeHint",
  "welcome.codeLength",
  "record.6NaLetraAtNumero",
  "record.kailanganCharactersAngInviteCode",
  "review.notFound",
];

/** Sentence words that only an English string would have. */
const ENGLISH_WORDS =
  /\b(the|and|your|you|with|from|enter|needs?|has|have|must|characters?|letters?)\b/i;
/** Words Spanish has its own for. */
const ENGLISH_FOR_ES = /\b(invite|code|characters?|needs?|account|email)\b/i;

describe("keys touched by the 2026-12-02 fixes", () => {
  it.each(ALL)("%s has every one, filled", (code) => {
    for (const key of TOUCHED) {
      expect([code, key, typeof MESSAGES[code][key]]).toEqual([code, key, "string"]);
      expect([code, key, MESSAGES[code][key].trim() === ""]).toEqual([code, key, false]);
    }
  });

  it("every language keeps the same placeholders for them", () => {
    for (const key of TOUCHED) {
      const want = (MESSAGES.tl[key].match(PLACEHOLDER) ?? []).sort();
      for (const code of ALL)
        expect([code, key, (MESSAGES[code][key].match(PLACEHOLDER) ?? []).sort()]).toEqual([
          code,
          key,
          want,
        ]);
    }
  });

  it("no new string is the Taglish copied into another language", () => {
    for (const key of [
      "requestError.payHrHold",
      "record.flagNeedsReason",
      "pantry.priceNegative",
      "pantry.priceInvalid",
    ])
      for (const code of ALL.filter((c) => c !== "tl"))
        expect([code, key, MESSAGES[code][key] === MESSAGES.tl[key]]).toEqual([code, key, false]);
  });
});

describe("invite-code step copy: each language is itself", () => {
  it("Taglish has no English sentence words and no 'characters'", () => {
    for (const key of INVITE_CODE_STRINGS) {
      const own = bare(MESSAGES.tl[key]);
      expect([key, ENGLISH_WORDS.test(own)]).toEqual([key, false]);
    }
  });

  it("Spanish has no English words in it", () => {
    for (const key of INVITE_CODE_STRINGS) {
      const own = bare(MESSAGES.es[key]);
      expect([key, ENGLISH_WORDS.test(own) || ENGLISH_FOR_ES.test(own)]).toEqual([key, false]);
    }
  });

  it.each(["zh-CN", "ja"] as const)("%s has no Latin words in it", (code) => {
    for (const key of INVITE_CODE_STRINGS)
      expect([code, key, /[A-Za-z]{2,}/.test(bare(MESSAGES[code][key]))]).toEqual([
        code,
        key,
        false,
      ]);
  });

  it("English says it in English", () => {
    expect(MESSAGES.en["welcome.codeLength"]).toMatch(/characters/);
  });
});

describe("pay and HR hold message", () => {
  it("is in each language, and none repeats the server's raw English sentence", () => {
    const RAW =
      "Pay and HR features are temporarily disabled while we make sure they follow the law.";
    for (const code of ALL)
      expect([code, MESSAGES[code]["requestError.payHrHold"] === RAW]).toEqual([code, false]);
    // Taglish keeps "feature" and "HR" as loan words; the server's sentence is not.
    expect(
      /(temporarily|disabled|follow|law|while)/i.test(MESSAGES.tl["requestError.payHrHold"]),
    ).toBe(false);
    for (const code of ["es", "zh-CN", "ja"] as const)
      expect([
        code,
        /(features?|follow|law|temporarily|disabled)/i.test(
          MESSAGES[code]["requestError.payHrHold"],
        ),
      ]).toEqual([code, false]);
  });
});
