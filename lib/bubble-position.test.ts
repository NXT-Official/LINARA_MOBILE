import { describe, expect, it } from "vitest";

import { clampBubble } from "./bubble-position";

const screen = { width: 390, height: 800 };
const bubble = { width: 200, height: 80 };
const trig = (x: number, y: number, w = 18, h = 18) => ({ x, y, width: w, height: h });
const base = { bubble, screen, margin: 16 };

function inside(p: { left: number; top: number; width: number; height: number }, margin = 16) {
  expect(p.left).toBeGreaterThanOrEqual(margin);
  expect(p.left + p.width).toBeLessThanOrEqual(screen.width - margin);
  expect(p.top).toBeGreaterThanOrEqual(margin);
  expect(p.top + p.height).toBeLessThanOrEqual(screen.height - margin);
}

describe("clampBubble", () => {
  it("opens under the trigger, left aligned, when there is room", () => {
    const p = clampBubble({ ...base, trigger: trig(100, 200) });
    expect(p).toMatchObject({ left: 100, top: 200 + 18 + 8, width: 200, placement: "below" });
  });

  it("trigger at the left edge: bubble stays 16 from the edge", () => {
    expect(clampBubble({ ...base, trigger: trig(0, 200) }).left).toBe(16);
    expect(clampBubble({ ...base, trigger: trig(-50, 200) }).left).toBe(16);
  });

  it("trigger at the right edge: bubble is pulled back inside", () => {
    const p = clampBubble({ ...base, trigger: trig(372, 200) });
    expect(p.left).toBe(390 - 16 - 200);
    inside(p);
    expect(clampBubble({ ...base, trigger: trig(5000, 200) }).left).toBe(174);
  });

  it("flips above when there is no room below and room above", () => {
    const p = clampBubble({ ...base, trigger: trig(100, 760) });
    expect(p.placement).toBe("above");
    expect(p.top).toBe(760 - 8 - 80);
    inside(p);
  });

  it("bottom-right corner", () => {
    const p = clampBubble({ ...base, trigger: trig(372, 780) });
    expect(p.placement).toBe("above");
    inside(p);
  });

  it("top-left corner", () => {
    const p = clampBubble({ ...base, trigger: trig(0, 0) });
    expect(p).toMatchObject({ left: 16, placement: "below" });
    inside(p);
  });

  it("top-right corner", () => {
    inside(clampBubble({ ...base, trigger: trig(390, 0) }));
  });

  it("no room above or below: slides up to fit, stays below", () => {
    const tall = { width: 200, height: 780 };
    const p = clampBubble({ ...base, bubble: tall, trigger: trig(100, 400) });
    expect(p.placement).toBe("below");
    expect(p.top).toBe(16);
    expect(p.height).toBe(768);
    inside(p);
  });

  it("a bubble taller than the screen is capped to the usable height", () => {
    const p = clampBubble({
      ...base,
      bubble: { width: 200, height: 5000 },
      trigger: trig(100, 400),
    });
    expect(p.height).toBe(800 - 32);
    expect(p.top).toBe(16);
    inside(p);
  });

  it("bubble wider than the screen is narrowed to screen minus both margins", () => {
    const p = clampBubble({ ...base, bubble: { width: 900, height: 80 }, trigger: trig(300, 200) });
    expect(p.width).toBe(390 - 32);
    expect(p.left).toBe(16);
    inside(p);
  });

  it("zero sizes do not throw and stay inside", () => {
    const p = clampBubble({
      trigger: trig(100, 100, 0, 0),
      bubble: { width: 0, height: 0 },
      screen: { width: 0, height: 0 },
      margin: 0,
    });
    expect(p).toMatchObject({ left: 0, top: 0, width: 0, height: 0 });
    for (const v of [p.left, p.top, p.width, p.height]) expect(Number.isFinite(v)).toBe(true);
  });

  it("screen smaller than two margins gives a zero width bubble at the margin, never negative", () => {
    const p = clampBubble({
      trigger: trig(0, 0),
      bubble,
      screen: { width: 20, height: 20 },
      margin: 16,
    });
    expect(p.width).toBe(0);
    expect(p.height).toBeGreaterThanOrEqual(0);
    expect(p.left).toBe(16);
  });

  it("NaN and Infinity anywhere give finite numbers", () => {
    const bad = Number.NaN;
    const p = clampBubble({
      trigger: { x: bad, y: Number.POSITIVE_INFINITY, width: bad, height: bad },
      bubble: { width: bad, height: Number.NEGATIVE_INFINITY },
      screen: { width: bad, height: Number.POSITIVE_INFINITY },
      margin: bad,
    });
    for (const v of [p.left, p.top, p.width, p.height]) expect(Number.isFinite(v)).toBe(true);
    expect(p.width).toBeGreaterThanOrEqual(0);
    expect(p.height).toBeGreaterThanOrEqual(0);
  });

  it("a negative margin is treated as zero", () => {
    const p = clampBubble({ ...base, margin: -40, trigger: trig(-100, 200) });
    expect(p.left).toBe(0);
  });

  it("negative trigger coordinates are clamped, not mirrored", () => {
    const p = clampBubble({ ...base, trigger: trig(-10, -300) });
    expect(p.top).toBeGreaterThanOrEqual(16);
    inside(p);
  });

  it("the gap under the trigger can be set", () => {
    expect(clampBubble({ ...base, gap: 0, trigger: trig(100, 200) }).top).toBe(218);
  });
});
