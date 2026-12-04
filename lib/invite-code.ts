import type { MessageKey } from "./i18n/instance";

/** A member invite code is this many characters (../LINARA people.actions.ts generateInviteCode). */
export const INVITE_CODE_LENGTH = 6;

/**
 * What stays in the code field as she types: letters and numbers, upper case.
 * Spaces and symbols are dropped, so a pasted "ab c 12" fills the six places
 * instead of leaving spaces to use them up (QA 2026-12-02 F-07).
 */
export function cleanInviteCodeInput(text: string): string {
  // NFKC first: a full-width "ＫＰ２" from a CJK keyboard becomes "KP2" instead of vanishing.
  return text
    .normalize("NFKC")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
}

/** The characters a code is made of (../LINARA people.actions.ts generateInviteCode): no I, O, 0 or 1. */
const CODE_RUN = /(?:^|[^A-Za-z0-9])([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6})(?![A-Za-z0-9])/g;

/**
 * What the code field holds after a change. Typed or pasted bare, it is the
 * first six cleaned characters. A paste with words around the code ("Code:
 * K7P2QX") is searched first: when exactly one run of six code characters,
 * bounded by non-alphanumerics, is in it, that run is the code, instead of
 * the first six letters of "Code" and what follows. Two or more candidates
 * are ambiguous, so the plain first six apply.
 */
export function inviteCodeFromInput(text: string): string {
  const upper = text.normalize("NFKC").toUpperCase();
  const runs = [...upper.matchAll(CODE_RUN)];
  if (runs.length === 1) return runs[0][1];
  return cleanInviteCodeInput(text).slice(0, INVITE_CODE_LENGTH);
}

/** Whether a (cleaned) code is the right length to look up. */
export function isInviteCodeLength(code: string): boolean {
  return code.length === INVITE_CODE_LENGTH;
}

/**
 * What the lookup of a code came to:
 *  - "found": the invite exists, is unclaimed and has not expired.
 *  - "unknown": no such invite. An expired code, an already claimed one and a
 *    code that never existed are the same answer from the database (an empty
 *    result, or "Invitation code not found"; ../LINARA/supabase/
 *    add-helper-invite-expiry.sql), so they are told the same way.
 *  - "network": the question did not get an answer (no signal, a timeout, a
 *    server error). Nothing is known about the code, so it must not be
 *    called wrong.
 */
export type InviteLookupOutcome = "found" | "unknown" | "network";

const NO_ANSWER =
  /network request failed|failed to fetch|fetch failed|timed? ?out|load failed|network|abort/i;
// The database's own words, nothing looser: "JWT expired" is an expired
// session, not a wrong code. lookup_pending_invite answers an empty result;
// flag_invite raises "Invitation code not found"; claim_helper_invite and
// join_household_with_invite raise "Invitation code not found or already
// claimed" (../LINARA/supabase/add-helper-invite-expiry.sql). "Invalid code or
// already claimed" is this app's own InviteLookupError text.
const NOT_FOUND =
  /^(invitation code not found( or already claimed)?|invalid code or already claimed)\.?$/i;

export function inviteLookupOutcome(
  row: unknown,
  errorMessage?: string | null,
): InviteLookupOutcome {
  const message = (errorMessage ?? "").trim();
  if (message) {
    if (NO_ANSWER.test(message)) return "network";
    if (NOT_FOUND.test(message)) return "unknown";
    // An error that is neither: the code was never judged.
    return "network";
  }
  return row ? "found" : "unknown";
}

/** The sentence under the code field for a lookup that did not find the invite. */
export function inviteFailureKey(outcome: Exclude<InviteLookupOutcome, "found">): MessageKey {
  return outcome === "network" ? "serviceError.unreachable" : "review.notFound";
}
