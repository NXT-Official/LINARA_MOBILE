import { colors } from "./theme";

/** The member tabs, in their fixed order (reference page 8). */
export const TAB_ROUTES = ["today", "week", "pantry", "pay", "record"] as const;
export type TabRoute = (typeof TAB_ROUTES)[number];

export type TabLook = {
  /** Icon and label colour. */
  color: string;
  /** The sage tint pill behind the icon; the label is Bold with it. */
  pill: boolean;
  /** Whether a tap opens the tab. */
  pressable: boolean;
  /** The reason read after the tab's name, or null when the tab is plain. */
  a11yKey: "tabLock.noHousehold" | "plan.tabNotOnPlan" | null;
};

/**
 * How one tab is drawn and behaves (reference pages 8 and 12).
 *
 * - Open: header green on the sage pill when active, faint grey otherwise.
 * - Between households (`hasHousehold` false): only My record opens; every
 *   other tab is the locked grey and cannot be pressed.
 * - Pantry off the household's plan: locked grey but still pressable, so she
 *   can read why; once she is on it the pill and the readable green show.
 *
 * `pantryOnPlan` comes from `featureOpen("pantry", plan)`, which says open
 * while the plan is not known (loading, offline), so a bad signal never greys
 * the tab. Only Pantry reads it.
 */
export function tabLook(input: {
  route: TabRoute;
  active: boolean;
  pantryOnPlan: boolean;
  hasHousehold: boolean;
}): TabLook {
  const { route, active, pantryOnPlan, hasHousehold } = input;

  if (!hasHousehold && route !== "record") {
    return { color: colors.locked, pill: false, pressable: false, a11yKey: "tabLock.noHousehold" };
  }

  const open: TabLook = active
    ? { color: colors.headerGreen, pill: true, pressable: true, a11yKey: null }
    : { color: colors.faint, pill: false, pressable: true, a11yKey: null };

  if (route === "pantry" && !pantryOnPlan) {
    return {
      ...open,
      color: active ? colors.headerGreen : colors.locked,
      a11yKey: "plan.tabNotOnPlan",
    };
  }
  return open;
}

/** The member frame is drawn 390 px wide; the pill is 56 by 30 there. */
const FRAME_WIDTH = 390;

/**
 * The active-tab pill and its icon, fluid with the window like the rest of the
 * drawing (0.9 to 1.25 times the 390 px sizes). A junk width gives the drawn size.
 */
export function pillMetrics(windowWidth: number): { width: number; height: number; icon: number } {
  const k = Number.isFinite(windowWidth) && windowWidth > 0 ? windowWidth / FRAME_WIDTH : 1;
  const s = Math.min(1.25, Math.max(0.9, k));
  return { width: Math.round(56 * s), height: Math.round(30 * s), icon: Math.round(22 * s) };
}
