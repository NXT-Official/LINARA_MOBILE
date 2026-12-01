// @ts-expect-error @types/node isn't installed; vitest runs in Node, so the module is there.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { bodyFontFor } from "./typography";
import { fonts } from "./theme";

describe("bodyFontFor", () => {
  it("gives unstyled text the regular body face", () => {
    expect(bodyFontFor(undefined, undefined)).toEqual({
      fontFamily: fonts.body,
      fontWeight: "normal",
    });
  });

  it.each([
    ["400", fonts.body],
    ["normal", fonts.body],
    [400, fonts.body],
    ["500", fonts.bodyMedium],
    ["599", fonts.bodyMedium],
    ["600", fonts.bodySemiBold],
    ["650", fonts.bodySemiBold],
    ["700", fonts.bodyBold],
    ["bold", fonts.bodyBold],
    ["800", fonts.bodyBold],
    [900, fonts.bodyBold],
  ] as const)("weight %s draws with %s", (weight, family) => {
    expect(bodyFontFor(undefined, weight)?.fontFamily).toBe(family);
  });

  it("clears the weight so the platform doesn't thicken the bold file again", () => {
    expect(bodyFontFor(undefined, "700")?.fontWeight).toBe("normal");
  });

  it("leaves a heading or wordmark that names its own family alone", () => {
    expect(bodyFontFor(fonts.displayBold, "700")).toBeNull();
    expect(bodyFontFor(fonts.wordmark, undefined)).toBeNull();
  });

  it("a weight it can't read falls back to regular, never bold", () => {
    expect(bodyFontFor(undefined, "heavy")?.fontFamily).toBe(fonts.body);
    expect(bodyFontFor(undefined, "")?.fontFamily).toBe(fonts.body);
  });
});

describe("fonts", () => {
  const poppinsNames = Object.values(fonts);
  // The families useFonts registers in app/_layout.tsx, read from the source:
  // the layout itself imports native modules and can't run under vitest.
  const layout = readFileSync(new URL("../app/_layout.tsx", import.meta.url), "utf8");
  const loaded = [...(layout.match(/useFonts\(\{([^}]*)\}\)/)?.[1] ?? "").matchAll(/\w+/g)].map(
    (m) => m[0],
  );
  const pkgTypes = readFileSync(
    new URL("../node_modules/@expo-google-fonts/poppins/index.d.ts", import.meta.url),
    "utf8",
  );

  it("is Poppins only", () => {
    for (const name of poppinsNames) expect(name).toMatch(/^Poppins_\d{3}\w+$/);
  });

  it("every font key is a weight the root layout loads", () => {
    expect(loaded.length).toBeGreaterThan(0);
    for (const name of poppinsNames) expect([name, loaded.includes(name)]).toEqual([name, true]);
  });

  it("loads only the four weights the design uses, and each exists in the package", () => {
    expect([...loaded].sort()).toEqual([
      "Poppins_400Regular",
      "Poppins_500Medium",
      "Poppins_600SemiBold",
      "Poppins_700Bold",
    ]);
    for (const name of loaded) expect([name, pkgTypes.includes(name)]).toEqual([name, true]);
  });

  it("the weights run regular, medium, semibold, bold", () => {
    expect([fonts.body, fonts.bodyMedium, fonts.bodySemiBold, fonts.bodyBold]).toEqual([
      "Poppins_400Regular",
      "Poppins_500Medium",
      "Poppins_600SemiBold",
      "Poppins_700Bold",
    ]);
  });
});
