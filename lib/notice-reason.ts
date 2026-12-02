/**
 * "May mali? Sabihin sa manager" must carry a reason: a chosen option, or
 * words she typed. The server stores whatever it is sent (invite_flags has no
 * check on `note`), so this is the only gate (QA 2026-12-02 F-02).
 */

/**
 * Characters that draw nothing: zero-width spaces and joiners, word joiner,
 * invisible math operators, the byte-order mark, soft hyphen, the Mongolian
 * vowel separator, the combining grapheme joiner, and bidi controls. Emoji
 * are not in here: a face is text. (U+200D joins emoji, so a lone one is
 * dropped but a family emoji still keeps its faces.)
 */
const INVISIBLE = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ﻿ﾠ]/g;

/** Her typed words with invisible characters removed and the ends trimmed. */
export function cleanNoticeText(raw: string): string {
  return raw.replace(INVISIBLE, "").trim();
}

/** Whether what she gave is enough to send: an option chosen, or real typed text. */
export function noticeHasReason(field: string | null | undefined, note: string): boolean {
  return Boolean(field) || cleanNoticeText(note).length > 0;
}
