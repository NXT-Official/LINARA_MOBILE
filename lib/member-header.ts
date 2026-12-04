/**
 * The pure parts of the member header and account sheet (reference pages 6 and
 * 7): her initials, the "Job · Living arrangement" line and the greeting.
 * Relative imports only, so they are tested without the app.
 */

const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
const WHITESPACE = /\s+/u;

/** The first letter or number of a word, as one whole code point, capitalised. */
function firstSymbol(word: string): string {
  for (const ch of word) {
    if (LETTER_OR_NUMBER.test(ch)) return Array.from(ch.toUpperCase())[0] ?? "";
  }
  return "";
}

/**
 * Her initials for the circle: the first letter of her first and of her last
 * word, in capitals ("Cristina Aguilar" is "CA", "Cristina" is "C", "Maria de
 * la Cruz" is "MC"). Words with no letter or number (emoji, dashes) are
 * skipped; a CJK character or a letter outside the first plane stays whole.
 * Nothing usable, or not a string, is "?".
 */
export function initialsOf(name: string | null | undefined): string {
  if (typeof name !== "string") return "?";
  const symbols = name
    .trim()
    .split(WHITESPACE)
    .map(firstSymbol)
    .filter((s) => s !== "");
  if (symbols.length === 0) return "?";
  if (symbols.length === 1) return symbols[0];
  return symbols[0] + symbols[symbols.length - 1];
}

const SEPARATOR = " · ";

/**
 * "Laundry · Stay-out": her job, then how she lives (reference pages 6 and 7).
 * A missing or blank half is left out together with its separator.
 */
export function householdLine(
  job: string | null | undefined,
  living: string | null | undefined,
): string {
  return [job, living]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter((part) => part !== "")
    .join(SEPARATOR);
}

/** The message key for a stored living arrangement; anything else has none. */
export function livingKey(
  employment: string | null | undefined,
): "shell.livingIn" | "shell.livingOut" | null {
  if (employment === "live-in") return "shell.livingIn";
  if (employment === "live-out") return "shell.livingOut";
  return null;
}

/**
 * The Today greeting in three pieces, so the first name (the apricot word) is
 * set by position and never by searching the sentence for it: a name that is
 * also a word of the greeting ("Good") would colour the wrong one.
 * "Good morning, " + "Cristina" + ".". No name is "Good morning.".
 */
export function greetingParts(
  greeting: string,
  firstName: string | null | undefined,
): { before: string; name: string; after: string } {
  const name = typeof firstName === "string" ? firstName.trim() : "";
  const lead = typeof greeting === "string" ? greeting.trim() : "";
  if (!lead && !name) return { before: "", name: "", after: "" };
  if (!name) return { before: lead, name: "", after: "." };
  return { before: lead ? `${lead}, ` : "", name, after: "." };
}
