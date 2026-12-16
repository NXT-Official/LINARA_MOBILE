// @ts-expect-error @types/node isn't installed; vitest runs in Node, so the module is there.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LOCALES, localeChipCode } from "./locales";
import { RESOURCES } from "./resources";
import { noBreak } from "../typography";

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

const MESSAGES = Object.fromEntries(
  LOCALES.map((l) => [l.code, flatten(RESOURCES[l.code].translation)]),
) as Record<(typeof LOCALES)[number]["code"], Record<string, string>>;

// The files that draw the sign-in screens. Their `t("...")` keys are read from
// the source, so a key added to a screen but missed in one language fails here.
const SOURCES = [
  "app/(auth)/sign-in.tsx",
  "app/(auth)/create-account.tsx",
  "app/(auth)/forgot-password.tsx",
  "app/(auth)/welcome.tsx",
  "components/ui/auth-frame.tsx",
  "components/ui/text-field.tsx",
  "components/ui/primary-button.tsx",
  "components/features/account/language-menu.tsx",
];

const AUTH_KEYS = [
  ...new Set(
    SOURCES.flatMap((file) => {
      const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8") as string;
      return [...src.matchAll(/\bt\(\s*"([\w.]+)"/g)].map((m) => m[1]);
    }),
  ),
].sort();

const BANNED = [/\bhelpers?\b/i, /\badmins?\b/i, /\bfamil(y|ies)\b/i, /\blog[ -]?in\b/i];
const PLACEHOLDER = /\{\w+\}/g;
/** Words that show up only if a string was left in English. Taglish keeps loan words (email, account, reset link) on purpose, so they are not here. */
const ENGLISH = /(the|and|your|you|with|from|enter|which|have|new|here)/i;
/** Spanish has no reason for these either. */
const ENGLISH_ES = /(account|reset|link|forgot|sign|password|email|invite)/i;
/** An example address in a hint ("rosa@gmail.com") is Latin in every language. */
const EXAMPLE_EMAIL = /\S+@\S+\.\w+/g;

const ALL = LOCALES.map((l) => l.code);
const NON_ENGLISH = ALL.filter((c) => c !== "en");
const SCREEN_AREAS = ["signIn.", "create.", "forgot.", "welcome.", "frame."];
const screenKeys = Object.keys(MESSAGES.en).filter((k) =>
  SCREEN_AREAS.some((a) => k.startsWith(a)),
);

describe("sign-in screens: the keys they use", () => {
  it("finds the keys in the source (the scan itself works)", () => {
    expect(AUTH_KEYS.length).toBeGreaterThan(30);
    expect(AUTH_KEYS).toEqual(
      expect.arrayContaining(["signIn.title", "frame.legal", "frame.showPassword", "common.email"]),
    );
  });

  it.each(ALL)("%s has every key, none empty", (code) => {
    for (const key of AUTH_KEYS) {
      expect([code, key, typeof MESSAGES[code][key]]).toEqual([code, key, "string"]);
      expect([code, key, MESSAGES[code][key].trim() === ""]).toEqual([code, key, false]);
    }
  });

  it("every language keeps the same placeholders", () => {
    for (const key of AUTH_KEYS) {
      const want = (MESSAGES.en[key].match(PLACEHOLDER) ?? []).sort();
      for (const code of ALL)
        expect([code, key, (MESSAGES[code][key].match(PLACEHOLDER) ?? []).sort()]).toEqual([
          code,
          key,
          want,
        ]);
    }
  });

  it("a heading's {accent} placeholder is present, with the accent word in its own key", () => {
    for (const code of ALL) {
      for (const area of ["signIn", "create", "forgot", "welcome"]) {
        expect([code, area, MESSAGES[code][`${area}.title`].includes("{accent}")]).toEqual([
          code,
          area,
          true,
        ]);
        expect(MESSAGES[code][`${area}.titleAccent`].trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("sign-in screens: copy rules", () => {
  it("no banned word in any language: helper, admin, family, Log in", () => {
    for (const code of ALL)
      for (const key of screenKeys)
        for (const word of BANNED)
          expect([code, key, word.test(MESSAGES[code][key])]).toEqual([code, key, false]);
  });

  it("the English copy uses the agreed words and the drawing's text", () => {
    const en = MESSAGES.en;
    expect(en["signIn.submit"]).toBe("Sign in");
    expect(en["signIn.title"].replace("{accent}", en["signIn.titleAccent"])).toBe("Let’s sign in");
    expect(en["create.title"].replace("{accent}", en["create.titleAccent"])).toBe(
      "Create an account",
    );
    expect(en["forgot.title"].replace("{accent}", en["forgot.titleAccent"])).toBe(
      "Reset your password",
    );
    expect(en["frame.tagline"]).toBe("Everyone on the same page");
    expect(en["create.helperTitle"]).toContain("member");
    expect(en["create.employerTitle"]).toContain("household");
    expect(en["frame.legal"]).toBe("By continuing, you agree to our {terms} and {privacy}.");
  });

  it("no English left in the other languages: each string differs from English", () => {
    // Loan words Taglish keeps whole, on purpose; nothing else may match English.
    const SAME_TL = new Set([
      "welcome.codeLabel",
      "signIn.titleAccent",
      "create.titleAccent",
      "forgot.titleAccent",
      "welcome.titleAccent",
    ]);
    for (const code of NON_ENGLISH)
      for (const key of screenKeys.filter((k) => !(code === "tl" && SAME_TL.has(k)))) {
        const own = MESSAGES[code][key];
        // "Sign in" style loan words may appear inside a Taglish sentence, but never the whole string.
        expect([code, key, own === MESSAGES.en[key]]).toEqual([code, key, false]);
      }
  });

  it.each(["tl", "es"] as const)("%s has no English sentence words in the sign-in copy", (code) => {
    for (const key of screenKeys) {
      const own = MESSAGES[code][key].replace(PLACEHOLDER, "").replace(EXAMPLE_EMAIL, "");
      expect([code, key, ENGLISH.test(own)]).toEqual([code, key, false]);
      if (code === "es") expect([code, key, ENGLISH_ES.test(own)]).toEqual([code, key, false]);
    }
  });

  it.each(["zh-CN", "ja"] as const)("%s has no Latin words in the sign-in copy", (code) => {
    for (const key of screenKeys) {
      const own = MESSAGES[code][key].replace(PLACEHOLDER, "").replace(EXAMPLE_EMAIL, "");
      expect([code, key, /[A-Za-z]{2,}/.test(own)]).toEqual([code, key, false]);
    }
  });

  it("long translations stay short enough to fit a 375 pt card", () => {
    // The card text is about 280 pt wide; labels and links must not need more than a line or two.
    for (const code of ALL) {
      for (const key of ["signIn.forgot", "signIn.newHere", "signIn.create", "signIn.link"])
        expect([code, key, MESSAGES[code][key].length <= 30]).toEqual([code, key, true]);
    }
  });
});

describe("email placeholder and legal links", () => {
  // The placeholder is an example, marked as one ("e.g.", "hal." in Tagalog).
  // The QA flows find the email field by this text, so it must stay an example
  // address with its marker, never a bare address that reads as prefilled.
  it.each(ALL)("%s: the email placeholder is a marked example address", (code) => {
    const text = MESSAGES[code]["common.emailPlaceholder"];
    // "<marker> <address>"; Japanese writes the marker with a full-width colon and no space.
    const m = /^(.*?)[\s：:]*([^\s：:]+@\S+)$/u.exec(text);
    expect([code, m !== null]).toEqual([code, true]);
    expect([code, (m?.[1] ?? "").trim().length > 0]).toEqual([code, true]);
  });

  it.each(ALL)("%s: each legal link phrase renders with no breaking space", (code) => {
    for (const key of ["frame.legalTerms", "frame.legalPrivacy"]) {
      const shown = noBreak(MESSAGES[code][key]);
      expect([code, key, /[ \t]/.test(shown)]).toEqual([code, key, false]);
      expect(shown.length).toBe(MESSAGES[code][key].length);
    }
  });

  it("the legal sentence still has room to wrap between the two links", () => {
    for (const code of ["en", "tl", "es"] as const)
      expect(
        MESSAGES[code]["frame.legal"]
          .split(/\{\w+\}/)
          .join("")
          .includes(" "),
      ).toBe(true);
  });

  it("the legal line shows on sign in, create account and the member-code step, not forgot password", () => {
    const read = (f: string) =>
      readFileSync(new URL(`../../app/(auth)/${f}`, import.meta.url), "utf8") as string;
    expect(read("welcome.tsx")).toContain("<AuthFrame legal>");
    expect(read("sign-in.tsx")).toContain("<AuthFrame legal>");
    expect(read("create-account.tsx")).toContain("<AuthFrame legal>");
    expect(read("forgot-password.tsx")).not.toContain("<AuthFrame legal>");
  });
});

describe("language chip code", () => {
  it("is the short upper-case code of each language", () => {
    expect(LOCALES.map((l) => localeChipCode(l.code))).toEqual(["TL", "EN", "ES", "ZH", "JA"]);
  });
});
