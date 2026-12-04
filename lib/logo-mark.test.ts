import { describe, expect, it } from "vitest";

import {
  LOGO_BAR,
  LOGO_ROOF_POINTS,
  LOGO_ROOF_STROKE,
  LOGO_TILE_RADIUS,
  LOGO_VIEWBOX,
  logoBar,
  logoSegments,
} from "./logo-mark";

// Copied from the web mark (LINARA/src/components/shared/logo.tsx), on purpose:
// this repo's tests must run without the sibling checkout.
const WEB = {
  viewBox: 512,
  tileRx: 112,
  points: [
    [157, 143],
    [199, 181],
    [257, 117],
    [348, 208],
  ],
  stroke: 42,
  bar: { x: 221, y: 262, width: 69, height: 164, rx: 34.5 },
};

describe("logo mark data", () => {
  it("is the web mark's geometry", () => {
    expect(LOGO_VIEWBOX).toBe(WEB.viewBox);
    expect(LOGO_TILE_RADIUS).toBe(WEB.tileRx);
    expect(LOGO_ROOF_POINTS).toEqual(WEB.points);
    expect(LOGO_ROOF_STROKE).toBe(WEB.stroke);
    expect(LOGO_BAR).toEqual({ x: 221, y: 262, width: 69, height: 164, radius: WEB.bar.rx });
  });

  it("the roof points up: it rises to the middle point instead of dipping into a v", () => {
    expect(LOGO_ROOF_POINTS[2][1]).toBeLessThan(LOGO_ROOF_POINTS[1][1]);
    expect(Math.min(...LOGO_ROOF_POINTS.map((p) => p[1]))).toBe(117);
  });
});

describe("logoSegments", () => {
  for (const size of [48, 96, 512]) {
    it(`at ${size} pt each rotated box runs from one polyline point to the next`, () => {
      const k = size / 512;
      const segs = logoSegments(size);
      expect(segs).toHaveLength(3);
      segs.forEach((s, i) => {
        const cx = s.left + s.width / 2;
        const cy = s.top + s.height / 2;
        // The caps are not part of the run between the points.
        const half = (s.width - s.height) / 2;
        const rad = (s.angle * Math.PI) / 180;
        const [x0, y0] = LOGO_ROOF_POINTS[i];
        const [x1, y1] = LOGO_ROOF_POINTS[i + 1];
        expect(cx - Math.cos(rad) * half).toBeCloseTo(x0 * k, 6);
        expect(cy - Math.sin(rad) * half).toBeCloseTo(y0 * k, 6);
        expect(cx + Math.cos(rad) * half).toBeCloseTo(x1 * k, 6);
        expect(cy + Math.sin(rad) * half).toBeCloseTo(y1 * k, 6);
        expect(s.height).toBeCloseTo(42 * k, 6);
        expect(s.radius).toBeCloseTo(21 * k, 6);
      });
    });
  }

  it("angles go down-right, up-right, down-right: the roofline", () => {
    expect(logoSegments(48).map((s) => Math.sign(s.angle))).toEqual([1, -1, 1]);
  });

  it("stays inside the tile, caps included", () => {
    for (const s of logoSegments(48)) {
      const reach = (Math.abs(Math.cos((s.angle * Math.PI) / 180)) * s.width + s.height) / 2;
      const cx = s.left + s.width / 2;
      expect(cx - reach).toBeGreaterThanOrEqual(0);
      expect(cx + reach).toBeLessThanOrEqual(48);
    }
  });
});

describe("logoBar", () => {
  it("scales the bar and keeps it a capsule", () => {
    const b = logoBar(256);
    expect(b).toEqual({ left: 110.5, top: 131, width: 34.5, height: 82, radius: 17.25 });
    expect(b.radius * 2).toBeCloseTo(b.width, 6);
  });
});
