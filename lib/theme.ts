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
  /** Pantry tab when it is not on the household's plan (member reference, page 3). */
  locked: "#C9CECA",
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

const round1 = (n: number) => Math.round(n * 10) / 10;
/** A heading: line height 1.1, letter spacing -0.02em (React Native wants px). */
const heading = (fontSize: number) => ({
  fontSize,
  weight: 700 as const,
  fontFamily: fonts.bodyBold,
  lineHeight: round1(fontSize * 1.1),
  letterSpacing: round1(fontSize * -0.02 * 100) / 100,
});
/** Running text: line height 1.55 (the drawing says 1.5 to 1.6). */
const text = (fontSize: number, weight: 400 | 700) => ({
  fontSize,
  weight,
  fontFamily: weight === 700 ? fonts.bodyBold : fonts.body,
  lineHeight: round1(fontSize * 1.55),
  letterSpacing: 0,
});
/** Short single-line labels (buttons, chips, nav): a little air, no wrapping expected. */
const label = (fontSize: number, weight: 500 | 700, letterSpacing = 0) => ({
  fontSize,
  weight,
  fontFamily: weight === 700 ? fonts.bodyBold : fonts.bodyMedium,
  lineHeight: round1(fontSize * 1.3),
  letterSpacing,
});

/**
 * The member type scale (member reference, page 4; Poppins, drawn on a 390 px
 * frame). Spread a token into a style: it names the Poppins file for its
 * weight (`fontFamily`), which is what React Native needs; `weight` is for
 * reading and tests only, never put it in a style next to `fontFamily`.
 */
export const type = {
  greeting: heading(25),
  screenTitle: heading(24),
  sheetHeading: heading(17),
  switcherName: heading(16),
  cardTitle: label(14, 700),
  button: label(14, 700),
  item: text(13, 700),
  body: text(13, 400),
  /** Small print, muted ink. */
  small: text(12, 400),
  smallest: text(11, 400),
  /** "PAY", "REST OWED": write the words in capitals (or uppercase them in the component). */
  cardLabel: label(12, 700, 0.96),
  chip: label(11, 700),
  chipSmall: label(10, 700),
  navLabel: label(11, 500),
  navLabelActive: label(11, 700),
} as const;

export const radii = {
  button: 12,
  card: 17,
  chip: 999,
  input: 12,
  sheetTop: 24,
} as const;

export const space = {
  cardPadding: 12,
  cardGap: 8,
  screenSide: 16,
} as const;

/**
 * The one look of a disabled button, primary or secondary, on every screen.
 * Only the fill is washed out; the label stays dark enough to read
 * (lib/theme.test.ts holds it to 3:1 or better).
 */
export const disabledButton = {
  background: colors.sageTint,
  label: colors.mutedInk,
} as const;

/** Placeholder text in a field: the drawings' faint grey (a hint, never a value). */
export const placeholderColor = colors.faint;

/** The sign-in drawings are 375 pt wide (rendered 773 px, 2.06 px per pt). */
export const AUTH_DESIGN_WIDTH = 375;

/**
 * How much to enlarge the drawing's sizes on this window: the drawings keep
 * their proportions to the screen's width, so a 427 pt wide phone draws
 * everything 1.14 times the drawn point values. Clamped so a very narrow or
 * very wide window stays usable; junk widths give 1.
 */
export function authScale(windowWidth: number): number {
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) return 1;
  return Math.min(1.3, Math.max(0.9, windowWidth / AUTH_DESIGN_WIDTH));
}

/**
 * Sizes measured in the sign-in drawings (hm-02 to hm-05), in points at the
 * drawing's 375 pt width. Multiply by `authScale(width)` to use them. The
 * signed-in screens keep their own sizes (`size="auth"` opts in).
 */
export const authMetrics = {
  /** Green top: back button top below the status bar, and its corner radius. */
  headerPadTop: 14,
  headerPadX: 22,
  headerOverlap: 72,
  headerRadius: 28,
  backSize: 38,
  backRadius: 10,
  chipHeight: 31.5,
  chipMinWidth: 57,
  chipPadX: 11,
  chipGap: 5,
  chipIcon: 16,
  chipFont: 12,
  logoSize: 48,
  /** Back button bottom to the logo line, and the logo line to the card top. */
  backToLogo: 32,
  logoToCard: 33,
  logoGap: 12,
  brandFont: 17,
  brandLine: 22,
  taglineFont: 12,
  taglineLine: 17,
  cardMargin: 16,
  cardPadTop: 23,
  cardPadX: 21,
  cardPadBottom: 21,
  cardRadius: 20,
  cardGap: 16,
  headingSize: 23,
  headingLine: 29,
  hintSize: 14,
  hintLine: 20,
  labelSize: 12.5,
  labelGap: 7,
  fieldHeight: 50,
  fieldRadius: 13,
  fieldPadX: 16,
  inputSize: 14,
  buttonHeight: 50,
  buttonRadius: 12,
  buttonTextSize: 15,
  buttonMarginTop: 4,
  switchSize: 13,
} as const;

/**
 * A focused field (hm-02): a 1.5 pt dark green border inside a soft grey halo
 * about 3.5 pt wide. The halo is a wrapper view's fill (a shadow cannot draw a
 * coloured ring on Android); the colour is the drawing's sampled pixel.
 */
export const focusRing = {
  border: colors.headerGreen,
  halo: "#EBEDEC",
  borderWidth: 1.5,
  haloWidth: 3.5,
} as const;
