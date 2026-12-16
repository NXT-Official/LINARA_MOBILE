type Box = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };

export type BubblePosition = {
  left: number;
  top: number;
  width: number;
  height: number;
  placement: "below" | "above";
};

/** Junk (NaN, Infinity, negative) becomes 0. */
const size = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const coord = (n: number) => (Number.isFinite(n) ? n : 0);
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));

/**
 * Where a help bubble goes, in window coordinates. It hangs under its trigger,
 * left aligned with it, and flips above when the room below is too short and
 * the room above is enough. It never leaves the screen: `margin` is kept free
 * on every side, a bubble wider or taller than that is shrunk to fit, and
 * junk numbers (NaN, Infinity, negatives) count as zero so a bad measurement
 * cannot throw it off screen.
 */
export function clampBubble({
  trigger,
  bubble,
  screen,
  margin,
  gap = 8,
}: {
  trigger: Box;
  bubble: Size;
  screen: Size;
  margin: number;
  gap?: number;
}): BubblePosition {
  const m = size(margin);
  const g = size(gap);
  const sw = size(screen.width);
  const sh = size(screen.height);
  const usableW = Math.max(0, sw - 2 * m);
  const usableH = Math.max(0, sh - 2 * m);
  const width = Math.min(size(bubble.width), usableW);
  const height = Math.min(size(bubble.height), usableH);

  const left = clamp(coord(trigger.x), m, m + usableW - width);

  const tx = coord(trigger.y);
  const below = tx + size(trigger.height) + g;
  const above = tx - g - height;
  const fitsBelow = below + height <= sh - m;
  const fitsAbove = above >= m;
  const placement = !fitsBelow && fitsAbove ? "above" : "below";
  const top = clamp(placement === "above" ? above : below, m, m + usableH - height);
  return { left, top, width, height, placement };
}
