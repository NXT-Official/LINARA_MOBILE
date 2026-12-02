/**
 * The Linara logomark as data: the same 512 x 512 geometry the web dashboard
 * draws as SVG (LINARA/src/components/shared/logo.tsx): a rounded tile, a roof
 * zigzag stroked in apricot (round caps and joins) and a rounded cream bar.
 * The app has no SVG library, so `logoSegments` turns the polyline into
 * rounded rectangles that a View can draw (a round-capped stroke is exactly
 * a capsule per segment, and the capsules overlap into round joins).
 */
export const LOGO_VIEWBOX = 512;
export const LOGO_TILE_RADIUS = 112;
export const LOGO_ROOF_POINTS: readonly (readonly [number, number])[] = [
  [157, 143],
  [199, 181],
  [257, 117],
  [348, 208],
];
export const LOGO_ROOF_STROKE = 42;
export const LOGO_BAR = { x: 221, y: 262, width: 69, height: 164, radius: 34.5 } as const;

export type LogoSegment = {
  /** Top left of the unrotated box, in tile points. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Corner radius: half the stroke, so the ends are round. */
  radius: number;
  /** Rotation about the box's centre, in degrees. */
  angle: number;
};

/** The roof as one rounded, rotated box per segment, for a tile `size` points wide. */
export function logoSegments(size: number): LogoSegment[] {
  const k = size / LOGO_VIEWBOX;
  const stroke = LOGO_ROOF_STROKE * k;
  const out: LogoSegment[] = [];
  for (let i = 0; i < LOGO_ROOF_POINTS.length - 1; i++) {
    const [x0, y0] = LOGO_ROOF_POINTS[i];
    const [x1, y1] = LOGO_ROOF_POINTS[i + 1];
    const cx = ((x0 + x1) / 2) * k;
    const cy = ((y0 + y1) / 2) * k;
    // The caps add half a stroke at each end, so the box is a stroke longer.
    const width = Math.hypot(x1 - x0, y1 - y0) * k + stroke;
    out.push({
      left: cx - width / 2,
      top: cy - stroke / 2,
      width,
      height: stroke,
      radius: stroke / 2,
      angle: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI,
    });
  }
  return out;
}

/** The bar, in tile points. */
export function logoBar(size: number) {
  const k = size / LOGO_VIEWBOX;
  return {
    left: LOGO_BAR.x * k,
    top: LOGO_BAR.y * k,
    width: LOGO_BAR.width * k,
    height: LOGO_BAR.height * k,
    radius: LOGO_BAR.radius * k,
  };
}
