/**
 * Colour tokens for the native shell: the "Presko Haven" palette, the same
 * values as the web dashboard's tokens (header-green, apricot, accent-word and
 * so on; drawing in documentation/specs/presko-haven-ref, page 3). The older
 * names (sand, pineTeal, cardCream, terracotta*) stay so every screen keeps
 * compiling; they now point at the Presko Haven values. New code should use
 * the Presko names (headerGreen, apricot, neutralTint, ...).
 */
export const colors = {
  /** Page background (web `background`). */
  sand: "#F5F6F3",
  /** Header green (web `header-green`): primary buttons, headers, links. */
  pineTeal: "#3D5A45",
  /** Card surface: white (web `card`). */
  cardCream: "#FFFFFF",
  /** Apricot (web `apricot`): fills; words on it use apricotInk. */
  terracottaGold: "#E09F67",
  /** Words on white or the page (web `apricot-deep`, 4.5:1 or better there). */
  terracottaInk: "#9A5523",
  /** Apricot tint (web `apricot-tint`): rest-day wash, soft highlights. */
  terracottaWash: "#FBE6D5",
  ink: "#1E2B20",
  /** Small grey text (web `muted-ink`). */
  mutedInk: "#55625A",
  /** Lines and borders (web `neutral-tint`). */
  border: "#E4E8E1",
  /** "Late": emergencies and over budget. Fill / tint / words. */
  statusLate: "#C43B15",
  statusLateSoft: "#FBE0D8",
  statusLateInk: "#9A3B1E",
  /** The on-shift dot on the green header: light enough to read against it. */
  shiftDot: "#8FE3C4",

  // Presko Haven names (web tokens of the same name).
  headerGreen: "#3D5A45",
  headerGreenDeep: "#2F4636",
  apricot: "#E09F67",
  apricotTint: "#FBE6D5",
  apricotDeep: "#9A5523",
  /** Words on apricot. */
  apricotInk: "#2A1A0C",
  /** The one accent word in a heading ("sign in", "account"). Large text only: 4.0:1 on white. */
  accentWord: "#BD6A28",
  sageTint: "#DCE8DC",
  /** Lines, borders, empty progress. */
  neutralTint: "#E4E8E1",
  /** Struck-through text. Not for words that must be read: 3.7:1 on white. */
  faint: "#7C877F",
  cream: "#F5EFE6",
  greyChip: "#EEF0EC",
  roseChip: "#FBE0D8",
  roseInk: "#9A3B1E",
  softBlue: "#E3E7F2",
  ringTrack: "#C8D1C8",
} as const;

/**
 * Typography: Poppins only, in four weights (400, 500, 600, 700). Loaded via
 * `useFonts` in app/_layout.tsx; these family names must match the keys
 * passed there (lib/typography.test.ts checks it). Android and iOS don't pick
 * a bold file from one family name plus a weight, so each weight is its own
 * family. Body text gets its family from components/ui/text.tsx, so screens
 * only set a weight.
 */
export const fonts = {
  /** Card and section titles. */
  display: "Poppins_600SemiBold",
  /** Screen titles and headings. */
  displayBold: "Poppins_700Bold",
  /** The "Linara" wordmark. */
  wordmark: "Poppins_700Bold",
  body: "Poppins_400Regular",
  bodyMedium: "Poppins_500Medium",
  bodySemiBold: "Poppins_600SemiBold",
  bodyBold: "Poppins_700Bold",
} as const;
