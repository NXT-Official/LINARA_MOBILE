import { describe, expect, it } from "vitest";

import { featureOpen } from "./plan";
import { TAB_ROUTES, pillMetrics, tabLook, type TabRoute } from "./tab-look";
import { colors } from "./theme";

const ROUTES: readonly TabRoute[] = ["today", "week", "pantry", "pay", "record"];

const every = () =>
  ROUTES.flatMap((route) =>
    [true, false].flatMap((active) =>
      [true, false].flatMap((pantryOnPlan) =>
        [true, false].map((hasHousehold) => ({ route, active, pantryOnPlan, hasHousehold })),
      ),
    ),
  );

describe("tabLook", () => {
  it("the five tabs are in the fixed order", () => {
    expect([...TAB_ROUTES]).toEqual(["today", "week", "pantry", "pay", "record"]);
  });

  it("an open tab: green on the sage pill when active, faint grey otherwise", () => {
    expect(
      tabLook({ route: "today", active: true, pantryOnPlan: true, hasHousehold: true }),
    ).toEqual({
      color: colors.headerGreen,
      pill: true,
      pressable: true,
      a11yKey: null,
    });
    expect(
      tabLook({ route: "pay", active: false, pantryOnPlan: true, hasHousehold: true }),
    ).toEqual({
      color: colors.faint,
      pill: false,
      pressable: true,
      a11yKey: null,
    });
  });

  it("Pantry off the plan: locked grey, still pressable, announced as not on the plan", () => {
    expect(
      tabLook({ route: "pantry", active: false, pantryOnPlan: false, hasHousehold: true }),
    ).toEqual({
      color: colors.locked,
      pill: false,
      pressable: true,
      a11yKey: "plan.tabNotOnPlan",
    });
  });

  it("Pantry off the plan and open: it is where she is, so the pill and a readable green show", () => {
    const look = tabLook({
      route: "pantry",
      active: true,
      pantryOnPlan: false,
      hasHousehold: true,
    });
    expect(look.pill).toBe(true);
    expect(look.pressable).toBe(true);
    expect(look.color).toBe(colors.headerGreen);
    expect(look.a11yKey).toBe("plan.tabNotOnPlan");
  });

  it("the plan only matters to Pantry", () => {
    for (const route of ROUTES.filter((r) => r !== "pantry")) {
      for (const active of [true, false]) {
        for (const hasHousehold of [true, false]) {
          expect(tabLook({ route, active, pantryOnPlan: false, hasHousehold })).toEqual(
            tabLook({ route, active, pantryOnPlan: true, hasHousehold }),
          );
        }
      }
    }
  });

  it("between households only My record opens; the rest are locked and not pressable", () => {
    for (const route of ROUTES.filter((r) => r !== "record")) {
      for (const active of [true, false]) {
        for (const pantryOnPlan of [true, false]) {
          expect(tabLook({ route, active, pantryOnPlan, hasHousehold: false })).toEqual({
            color: colors.locked,
            pill: false,
            pressable: false,
            a11yKey: "tabLock.noHousehold",
          });
        }
      }
    }
    expect(
      tabLook({ route: "record", active: true, pantryOnPlan: true, hasHousehold: false }),
    ).toEqual({ color: colors.headerGreen, pill: true, pressable: true, a11yKey: null });
    expect(
      tabLook({ route: "record", active: false, pantryOnPlan: false, hasHousehold: false }),
    ).toEqual({ color: colors.faint, pill: false, pressable: true, a11yKey: null });
  });

  it("between households, Pantry says no household, not the plan", () => {
    expect(
      tabLook({ route: "pantry", active: false, pantryOnPlan: false, hasHousehold: false }).a11yKey,
    ).toBe("tabLock.noHousehold");
  });

  it("holds for all 40 combinations", () => {
    const all = every();
    expect(all).toHaveLength(40);
    for (const input of all) {
      const look = tabLook(input);
      // The pill is only ever on a tab she can be on, in the readable colour.
      if (look.pill) {
        expect(look.color).toBe(colors.headerGreen);
        expect(look.pressable).toBe(true);
      }
      // Never a pill on a tab she cannot press.
      if (!look.pressable) expect(look.pill).toBe(false);
      // The pill follows the active flag, except on a locked tab.
      if (look.pressable) expect(look.pill).toBe(input.active);
      // Only three colours exist.
      expect([colors.headerGreen, colors.faint, colors.locked]).toContain(look.color);
      // A locked colour always has a reason read to screen readers; a plain one never does.
      if (look.color === colors.locked) expect(look.a11yKey).not.toBeNull();
      if (look.color !== colors.locked && !(input.route === "pantry" && !input.pantryOnPlan)) {
        expect(look.a11yKey).toBeNull();
      }
    }
  });

  it("Pantry is open when the plan is not known yet, as it is today", () => {
    // Loading or offline with nothing saved: featureOpen says open, so the tab is normal.
    const unknown = featureOpen("pantry", undefined);
    expect(unknown).toBe(true);
    expect(
      tabLook({ route: "pantry", active: false, pantryOnPlan: unknown, hasHousehold: true }),
    ).toEqual({ color: colors.faint, pill: false, pressable: true, a11yKey: null });
  });

  it("Pantry closes only when the household's plan really leaves it out", () => {
    const free = featureOpen("pantry", {
      kind: "loaded",
      plan: { planId: "free", features: { pantry: false } },
    });
    const pro = featureOpen("pantry", {
      kind: "loaded",
      plan: { planId: "normal", features: { pantry: true } },
    });
    const garbled = featureOpen("pantry", { kind: "loaded", plan: { features: "yes" } });
    const missing = featureOpen("pantry", { kind: "missing" });
    expect([free, pro, garbled, missing]).toEqual([false, true, false, true]);
    expect(
      tabLook({ route: "pantry", active: false, pantryOnPlan: free, hasHousehold: true }).color,
    ).toBe(colors.locked);
    expect(
      tabLook({ route: "pantry", active: false, pantryOnPlan: pro, hasHousehold: true }).color,
    ).toBe(colors.faint);
  });
});

describe("pillMetrics", () => {
  it("is the drawn 56 by 30 pill on the 390 px frame", () => {
    expect(pillMetrics(390)).toEqual({ width: 56, height: 30, icon: 22 });
  });

  it("grows and shrinks with the window, within limits", () => {
    expect(pillMetrics(430).width).toBeGreaterThan(56);
    expect(pillMetrics(320).width).toBeLessThan(56);
    expect(pillMetrics(10)).toEqual(pillMetrics(0.9 * 390));
    expect(pillMetrics(5000)).toEqual(pillMetrics(1.25 * 390));
  });

  it("junk widths fall back to the drawn size, never NaN or zero", () => {
    for (const w of [NaN, Infinity, -Infinity, -5, 0]) {
      expect(pillMetrics(w)).toEqual({ width: 56, height: 30, icon: 22 });
    }
  });

  it("always whole numbers, and the icon fits inside the pill", () => {
    for (let w = 240; w <= 1200; w += 7) {
      const m = pillMetrics(w);
      for (const v of [m.width, m.height, m.icon]) expect(Number.isInteger(v)).toBe(true);
      expect(m.icon).toBeLessThan(m.height);
      expect(m.height).toBeLessThan(m.width);
    }
  });
});
