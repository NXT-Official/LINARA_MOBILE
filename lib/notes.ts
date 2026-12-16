/**
 * Private notes: the 500 character limit (member reference, page 10). A
 * character is a Unicode code point, so an emoji counts as one (a plain
 * `.length` counts it as two and a TextInput's `maxLength` would cut it in
 * half). A combined emoji or an accent written as two code points counts as
 * its parts; that is the rule, and it errs on the safe side of the server.
 */
export const NOTE_LIMIT = 500;

const asText = (text: unknown): string => (typeof text === "string" ? text : "");

/** How many characters the note has, by code point. Junk counts as nothing. */
export function noteCount(text: unknown): number {
  let n = 0;
  for (const _ of asText(text)) n += 1;
  return n;
}

/** The note cut to 500 characters, never in the middle of an emoji. Junk becomes "". */
export function clampNote(text: unknown): string {
  const s = asText(text);
  // 500 code points is at most 1000 UTF-16 units: skip the walk for anything shorter.
  if (s.length <= NOTE_LIMIT) return s;
  let out = "";
  let n = 0;
  for (const ch of s) {
    if (n === NOTE_LIMIT) break;
    out += ch;
    n += 1;
  }
  return out;
}

/** The count is at the limit (or over, which a paste can no longer reach after `clampNote`). */
export function noteAtLimit(text: unknown): boolean {
  return noteCount(text) >= NOTE_LIMIT;
}

/** Save is allowed once there is something other than spaces to keep. */
export function canSaveNote(text: unknown): boolean {
  return asText(text).trim().length > 0;
}

/** What goes to the server: trimmed, and never more than 500 characters. */
export function noteForServer(text: unknown): string {
  return clampNote(asText(text).trim()).trimEnd();
}

/**
 * Saved notes, newest first (reference page 10). The server already sorts
 * them, but a note queued offline is added on the phone and a date can be
 * missing: a note with no readable date goes last, and equal dates keep
 * their order. Returns a new list.
 */
export function newestFirst<T extends { createdAt?: unknown }>(notes: readonly T[]): T[] {
  const at = (n: T) => {
    const ms = typeof n.createdAt === "string" ? Date.parse(n.createdAt) : Number.NaN;
    return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
  };
  return notes
    .map((note, index) => ({ note, index, ms: at(note) }))
    .sort((a, b) => (a.ms === b.ms ? a.index - b.index : b.ms - a.ms))
    .map((x) => x.note);
}
