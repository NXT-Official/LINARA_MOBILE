import { fonts } from "./theme";

type Weight = string | number | undefined;

/**
 * The Poppins file for a text's weight, or null when the text already names
 * its own family (a heading, the wordmark). Android and iOS don't pick a bold
 * file from one family name plus a weight, so each weight is its own family:
 * under 500 is regular, 500 medium, 600 semibold, 700 and up bold.
 */
export function bodyFontFor(
  fontFamily: string | undefined,
  fontWeight: Weight,
): { fontFamily: string; fontWeight: "normal" } | null {
  if (fontFamily) return null;
  const w = fontWeight === "bold" ? 700 : Number(fontWeight ?? 400);
  const family = !Number.isFinite(w)
    ? fonts.body
    : w < 500
      ? fonts.body
      : w < 600
        ? fonts.bodyMedium
        : w < 700
          ? fonts.bodySemiBold
          : fonts.bodyBold;
  // The weight is in the file now; leaving it set makes Android thicken the
  // bold file again and iOS fall back to the system font.
  return { fontFamily: family, fontWeight: "normal" as const };
}

/**
 * A phrase that must stay on one line (a link such as "Mga Tuntunin"): its
 * spaces become no-break spaces, so a line wraps before or after the phrase,
 * never inside it. Android's line breaker honours U+00A0.
 */
export function noBreak(text: string): string {
  return text.replace(/[ \t]+/g, " ");
}
