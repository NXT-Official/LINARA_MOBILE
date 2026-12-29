// @ts-expect-error @types/node isn't installed; vitest runs in Node, so the module is there.
import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { SHIFT_SECTION_ENABLED } from "./shift-section";
import { shiftHoursLabel } from "./shift-chips";
import { taskChips } from "./task-chips";
import { dayPhase } from "./today";

/** Copy a member can no longer reach while shifts are hidden, by file and key. */
const BEHIND_THE_SWITCH = new Set([
  "auth.review.shift",
  "auth.flag.shift",
  "today.today.hindiMaLoadAngShift",
  "today.today.ipinadalaItoKahitOffShift",
  "today.today.availableOnShiftHint",
  "today.today.lampasSaOras",
  "today.today.chipAfterHours",
  "today.close.afterShift",
  "week.week.shiftLabel",
]);
const FILES: { name: string; path: string }[] = (readdirSync("locales") as string[]).flatMap((l) =>
  ["auth", "today", "week"].map((name) => ({ name, path: `locales/${l}/${name}.json` })),
);

function strings(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  return Object.entries(node as object).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
}

describe("hours and shifts are hidden in the member app", () => {
  it("is switched off, the same as the web app's switch", () => {
    expect(SHIFT_SECTION_ENABLED).toBe(false);
  });

  it("never ends her day by the clock, so a task sent at any hour shows", () => {
    const shift = { shiftStart: "06:00:00", shiftEnd: "19:00:00", weeklyRestDay: 0 };
    for (let h = 0; h < 24; h++)
      expect(dayPhase(new Date(2026, 8, 30, h), shift), `${h}:00`).toBe("on_shift");
  });

  it("shows no hours and no after-hours mark", () => {
    expect(shiftHoursLabel("07:00:00", "19:00:00")).toBeNull();
    expect(taskChips("todo", true)).toEqual([{ variant: "green", key: "today.chipToday" }]);
  });

  it.each(readdirSync("locales") as string[])("%s does not call a Today view Hours", (lang) => {
    const { layout } = JSON.parse(readFileSync(`locales/${lang}/today.json`, "utf8"));
    expect(layout.timeline).toBeTruthy();
    expect(layout.timeline).not.toMatch(/^(hours|oras|horas|时间|時間)$/i);
  });

  it.each(FILES)("$path leaves no shift wording on her screens", ({ name, path }) => {
    const left = strings(JSON.parse(readFileSync(path, "utf8")))
      .filter(([key]) => !BEHIND_THE_SWITCH.has(`${name}.${key}`))
      .filter(([, text]) => /\bshifts?\b|\bturnos?\b|シフト|班次/i.test(text));
    expect(left).toEqual([]);
  });
});
