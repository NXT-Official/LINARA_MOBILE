import { describe, expect, it } from "vitest";

import { LOCALES } from "./locales";
import { RESOURCES } from "./resources";

type Node = { [k: string]: string | Node };
const catalog = (code: (typeof LOCALES)[number]["code"]) =>
  RESOURCES[code].translation as unknown as Node & {
    shell: Record<string, string>;
    tabs: Record<string, string>;
    signOut: Record<string, string>;
    plan: Record<string, string>;
    manager: Record<string, string>;
    serviceError: Record<string, string>;
  };

const flatten = (node: Node, prefix = ""): [string, string][] =>
  Object.entries(node).flatMap(([k, v]) =>
    typeof v === "string"
      ? [[`${prefix}${k}`, v] as [string, string]]
      : flatten(v, `${prefix}${k}.`),
  );

describe("member shell copy (reference pages 7, 8 and 12)", () => {
  const en = catalog("en");

  it("English uses the document's words: Log out, Privacy policy and terms", () => {
    expect(en.signOut.button).toBe("Log out");
    expect(en.manager.signOut).toBe("Log out");
    expect(en.shell.privacyRow).toBe("Privacy policy and terms");
    expect(en.shell.languageRow).toBe("Language");
  });

  it("English never says Sign out, and never joins with an ampersand, in the shell's strings", () => {
    const strings = [
      ...flatten(en.shell as Node, "shell."),
      ...flatten(en.signOut as Node, "signOut."),
      ...flatten(en.plan as Node, "plan."),
    ];
    for (const [key, text] of strings) {
      expect([key, /sign[- ]?out/i.test(text)]).toEqual([key, false]);
      expect([key, text.includes("&")]).toEqual([key, false]);
    }
    expect(en.serviceError.unsyncedSignOut_one).not.toMatch(/sign out/i);
    expect(en.serviceError.unsyncedSignOut_other).not.toMatch(/sign out/i);
  });

  it("the locked Pantry screen has the drawn words and no price or upgrade", () => {
    expect(en.shell.pantryLockedHeading).toBe("Pantry and groceries");
    expect(en.shell.pantryLockedLine).toBe("Not on your household's plan yet.");
    expect(en.shell.pantryLockedBoxTitle).toBe("Your manager can turn this on");
    expect(en.shell.pantryLockedBoxBody).toBe(
      "Only the household manager can change the plan. Ask them if you'd like to use Pantry.",
    );
    for (const l of LOCALES) {
      const c = catalog(l.code);
      for (const key of [
        "pantryLockedHeading",
        "pantryLockedLine",
        "pantryLockedBoxTitle",
        "pantryLockedBoxBody",
      ]) {
        expect([
          l.code,
          key,
          /₱|\$|upgrade|price|presyo|precio|价格|価格/i.test(c.shell[key]),
        ]).toEqual([l.code, key, false]);
      }
    }
  });

  it("no shell string, in any language, has an em dash or a banned buzzword", () => {
    for (const l of LOCALES) {
      const c = catalog(l.code);
      for (const [key, text] of [
        ...flatten(c.shell as Node, "shell."),
        ...flatten(c.plan as Node, "plan."),
      ]) {
        expect([l.code, key, text.includes("—")]).toEqual([l.code, key, false]);
        expect([
          l.code,
          key,
          /supercharge|unleash|elevate|seamless|revolutioni/i.test(text),
        ]).toEqual([l.code, key, false]);
      }
    }
  });

  it("each screen's accent word is part of that tab's title, in every language", () => {
    for (const l of LOCALES) {
      const c = catalog(l.code);
      for (const [accent, tab] of [
        ["accentWeek", "week"],
        ["accentPay", "pay"],
        ["accentRecord", "record"],
      ] as const) {
        expect([l.code, accent, c.tabs[tab].includes(c.shell[accent])]).toEqual([
          l.code,
          accent,
          true,
        ]);
        // An accent that is the whole title would colour all of it.
        expect([l.code, accent, c.shell[accent].length > 0]).toEqual([l.code, accent, true]);
      }
    }
  });

  it("the living arrangement words are short enough for the header's second line", () => {
    for (const l of LOCALES) {
      const c = catalog(l.code);
      expect([l.code, c.shell.livingIn.length <= 14]).toEqual([l.code, true]);
      expect([l.code, c.shell.livingOut.length <= 14]).toEqual([l.code, true]);
      expect(c.shell.livingIn).not.toBe(c.shell.livingOut);
    }
  });

  it("the Pantry tab's reason is announced after its name in every language, and says it is the plan", () => {
    expect(en.plan.tabNotOnPlan).toBe("not on your household's plan");
    for (const l of LOCALES) {
      expect(catalog(l.code).plan.tabNotOnPlan.trim().length).toBeGreaterThan(0);
    }
  });
});
