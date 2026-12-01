// @ts-expect-error @types/node isn't installed; vitest runs in Node, so the module is there.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { colors } from "./theme";

const HEX = /^#[0-9A-F]{6}$/i;

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** WCAG relative luminance. */
function luminance([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** `top` laid over `base` at `alpha`: a plain translucent circle or chip on the green. */
function over(top: string, alpha: number, base: string): string {
  const mixed = rgb(top).map((v, i) => Math.round(v * alpha + rgb(base)[i] * (1 - alpha)));
  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// Every key the 660+ usages already rely on. Dropping one breaks a screen at runtime.
const LEGACY_KEYS = [
  "sand",
  "pineTeal",
  "cardCream",
  "terracottaGold",
  "terracottaInk",
  "terracottaWash",
  "ink",
  "mutedInk",
  "border",
  "statusLate",
  "statusLateSoft",
  "statusLateInk",
  "shiftDot",
];
const PRESKO_KEYS = [
  "headerGreen",
  "headerGreenDeep",
  "apricot",
  "apricotTint",
  "apricotDeep",
  "apricotInk",
  "accentWord",
  "sageTint",
  "neutralTint",
  "faint",
  "cream",
  "greyChip",
  "roseChip",
  "roseInk",
  "softBlue",
];

describe("theme colours", () => {
  it("keeps every existing key, and has every Presko Haven name", () => {
    for (const key of [...LEGACY_KEYS, ...PRESKO_KEYS])
      expect([key, key in colors]).toEqual([key, true]);
  });

  it("every colour is a valid 6 digit hex", () => {
    for (const [key, value] of Object.entries(colors))
      expect([key, HEX.test(value)]).toEqual([key, true]);
  });

  it("uses the Presko Haven values from the drawing", () => {
    expect(colors).toMatchObject({
      pineTeal: "#3D5A45",
      headerGreen: "#3D5A45",
      headerGreenDeep: "#2F4636",
      sand: "#F5F6F3",
      cardCream: "#FFFFFF",
      terracottaGold: "#E09F67",
      apricot: "#E09F67",
      terracottaInk: "#9A5523",
      apricotDeep: "#9A5523",
      terracottaWash: "#FBE6D5",
      apricotTint: "#FBE6D5",
      apricotInk: "#2A1A0C",
      accentWord: "#BD6A28",
      sageTint: "#DCE8DC",
      ink: "#1E2B20",
      mutedInk: "#55625A",
      faint: "#7C877F",
      border: "#E4E8E1",
      neutralTint: "#E4E8E1",
      cream: "#F5EFE6",
      greyChip: "#EEF0EC",
      roseChip: "#FBE0D8",
      statusLateSoft: "#FBE0D8",
      roseInk: "#9A3B1E",
      statusLateInk: "#9A3B1E",
      softBlue: "#E3E7F2",
    });
  });

  it("the old names and the new names that mean the same thing agree", () => {
    expect(colors.pineTeal).toBe(colors.headerGreen);
    expect(colors.border).toBe(colors.neutralTint);
    expect(colors.terracottaWash).toBe(colors.apricotTint);
  });
});

describe("contrast helper", () => {
  it("knows the extremes, so the checks below can fail", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(contrast("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
    // Faint grey on white is below AA for body text: the helper must say so.
    expect(contrast(colors.faint, colors.cardCream)).toBeLessThan(4.5);
  });
});

describe("text on the sign-in screens meets WCAG AA", () => {
  const AA = 4.5;
  // The lightest the green gets under a circle and under the language chip,
  // with the white opacities read from the components that draw them.
  const alphaIn = (file: string, after: string): number => {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8") as string;
    const m = src.slice(src.indexOf(after)).match(/rgba\(255,\s*255,\s*255,\s*([0-9.]+)\)/);
    if (!m) throw new Error(`no white overlay after "${after}" in ${file}`);
    return Number(m[1]);
  };
  const circleGreen = over(
    "#FFFFFF",
    alphaIn("components/ui/auth-frame.tsx", "circleLight: {"),
    colors.headerGreen,
  );
  const chipGreen = over(
    "#FFFFFF",
    alphaIn("components/features/account/language-menu.tsx", "chip: {"),
    circleGreen,
  );

  const normal: [string, string, string][] = [
    ["button words", colors.cardCream, colors.headerGreen],
    ["heading and field text on the card", colors.ink, colors.cardCream],
    ["field text, unfocused", colors.ink, colors.sand],
    ["hint and switch question", colors.mutedInk, colors.cardCream],
    ["placeholder, unfocused field", colors.mutedInk, colors.sand],
    ["legal line", colors.mutedInk, colors.sand],
    ["legal links", colors.ink, colors.sand],
    ["field labels and links", colors.headerGreen, colors.cardCream],
    ["error text on the card", colors.terracottaInk, colors.cardCream],
    ["error text on the page", colors.terracottaInk, colors.sand],
    ["wordmark", colors.cardCream, circleGreen],
    ["tagline", colors.sageTint, circleGreen],
    ["language code on its chip", colors.cardCream, chipGreen],
    ["choice title", colors.ink, colors.cardCream],
    ["choice body", colors.mutedInk, colors.cardCream],
  ];

  it.each(normal)("%s", (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA);
  });

  it("the accent word is large bold text (22 pt), so it needs 3:1", () => {
    expect(contrast(colors.accentWord, colors.cardCream)).toBeGreaterThanOrEqual(3);
  });
});
