// @ts-expect-error @types/node isn't installed; vitest runs in Node, so the module is there.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  AUTH_DESIGN_WIDTH,
  authMetrics,
  authScale,
  colors,
  disabledButton,
  focusRing,
  placeholderColor,
} from "./theme";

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

describe("disabled button and placeholder", () => {
  it("the disabled label is at least 3:1 against the disabled fill", () => {
    expect(contrast(disabledButton.label, disabledButton.background)).toBeGreaterThanOrEqual(3);
  });

  it("uses the agreed disabled look, not white words on the green at 45%", () => {
    expect(disabledButton).toEqual({ background: "#DCE8DC", label: "#55625A" });
    // The rejected look: white on the header green at 45% over white.
    expect(contrast("#FFFFFF", over(colors.headerGreen, 0.45, "#FFFFFF"))).toBeLessThan(3);
  });

  it("the button sets the colours itself instead of dimming with opacity", () => {
    const src = readFileSync(
      new URL("../components/ui/primary-button.tsx", import.meta.url),
      "utf8",
    );
    expect(src).not.toMatch(/opacity:\s*0\.[0-9]/);
    expect(src).toContain("disabledButton.background");
    expect(src).toContain("disabledButton.label");
  });

  it("the placeholder is the drawings' faint grey and stays at 3:1 on the field", () => {
    expect(placeholderColor).toBe("#7C877F");
    expect(contrast(placeholderColor, colors.sand)).toBeGreaterThanOrEqual(3);
    expect(contrast(placeholderColor, colors.cardCream)).toBeGreaterThanOrEqual(3);
  });

  it("the cursor and selection are the header green", () => {
    const src = readFileSync(new URL("../components/ui/text-field.tsx", import.meta.url), "utf8");
    expect(src).toContain("cursorColor={colors.headerGreen}");
    expect(src).toContain('SELECTION_COLOR = "#3D5A4559"');
  });
});

describe("sign-in screen scale (drawings are 375 pt wide)", () => {
  it("is 1 at the drawing's width and follows the window width", () => {
    expect(AUTH_DESIGN_WIDTH).toBe(375);
    expect(authScale(375)).toBe(1);
    // The Pixel-class test device: 1280 px at 3 px per pt.
    expect(authScale(1280 / 3)).toBeCloseTo(1.1378, 3);
  });

  it("is clamped, and survives junk widths", () => {
    expect(authScale(200)).toBe(0.9);
    expect(authScale(2000)).toBe(1.3);
    for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) expect(authScale(bad)).toBe(1);
  });

  it("holds the sizes measured in the drawings (pt at 375 wide)", () => {
    expect(authMetrics).toMatchObject({
      cardMargin: 16,
      cardPadTop: 23,
      cardPadX: 21,
      cardRadius: 20,
      headerOverlap: 72,
      headerRadius: 28,
      headingSize: 23,
      fieldHeight: 50,
      fieldRadius: 13,
      buttonHeight: 50,
      buttonRadius: 12,
      logoSize: 48,
      backSize: 38,
      chipHeight: 31.5,
      chipMinWidth: 57,
    });
  });

  it("every metric is a positive finite number", () => {
    for (const [key, value] of Object.entries(authMetrics))
      expect([key, Number.isFinite(value)]).toEqual([key, true]);
  });
});

describe("focused field ring", () => {
  it("is the drawing's dark green border with a soft grey halo, 1.5 pt wide, with room reserved", () => {
    expect(focusRing.border).toBe("#3D5A45");
    expect(focusRing.border).toBe(colors.headerGreen);
    expect(focusRing.halo).toBe("#EBEDEC");
    expect(focusRing.borderWidth).toBe(1.5);
    expect(focusRing.haloWidth).toBeGreaterThanOrEqual(3);
    expect(focusRing.haloWidth).toBeLessThanOrEqual(4);
  });

  it("the border stands out from the card (3:1 for a control edge), the halo stays quiet", () => {
    expect(contrast(focusRing.border, colors.cardCream)).toBeGreaterThanOrEqual(3);
    expect(contrast(focusRing.halo, colors.cardCream)).toBeLessThan(1.3);
  });

  it("the logo tile is the header green with a thin light outline, not the darker deep green", () => {
    const src = readFileSync(new URL("../components/ui/auth-frame.tsx", import.meta.url), "utf8");
    expect(src).toMatch(/logoTile:\s*\{[^}]*backgroundColor:\s*colors\.headerGreen,/s);
    expect(src).not.toContain("headerGreenDeep");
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
    ["legal line", colors.mutedInk, colors.sand],
    ["legal links", colors.ink, colors.sand],
    ["field labels and links", colors.headerGreen, colors.cardCream],
    ["error text on the card", colors.terracottaInk, colors.cardCream],
    ["error text on the page", colors.terracottaInk, colors.sand],
    ["wordmark", colors.cardCream, circleGreen],
    ["tagline (white at 80%)", over("#FFFFFF", 0.8, circleGreen), circleGreen],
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
