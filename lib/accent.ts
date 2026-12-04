export type AccentSplit = { before: string; match: string; after: string };

const isHigh = (c: number) => c >= 0xd800 && c <= 0xdbff;
const isLow = (c: number) => c >= 0xdc00 && c <= 0xdfff;

/**
 * Cuts `text` around the first occurrence of `accent` so a header can colour
 * one word. `before + match + after` is always `text`, in logical order (so
 * right-to-left text is not reordered). A missing, empty or non-string accent
 * gives the whole text in `before`. A match that would cut an emoji or other
 * surrogate pair in half counts as missing.
 */
export function splitAccent(text: string, accent: string): AccentSplit {
  const t = typeof text === "string" ? text : "";
  const a = typeof accent === "string" ? accent : "";
  const plain = { before: t, match: "", after: "" };
  if (!t || !a) return plain;
  const i = t.indexOf(a);
  if (i < 0) return plain;
  const end = i + a.length;
  const cutsStart = i > 0 && isHigh(t.charCodeAt(i - 1)) && isLow(t.charCodeAt(i));
  const cutsEnd = end < t.length && isHigh(t.charCodeAt(end - 1)) && isLow(t.charCodeAt(end));
  if (cutsStart || cutsEnd) return plain;
  return { before: t.slice(0, i), match: a, after: t.slice(end) };
}
