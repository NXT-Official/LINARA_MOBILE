import type { MessageKey } from "./i18n/instance";

/** A member invite code is this many characters (../LINARA people.actions.ts generateInviteCode). */
export const INVITE_CODE_LENGTH = 6;

/**
 * What stays in the code field as she types: letters and numbers, upper case.
 * Spaces and symbols are dropped, so a pasted "ab c 12" fills the six places
 * instead of leaving spaces to use them up (QA 2026-12-02 F-07).
 */
export function cleanInviteCodeInput(text: string): string {
  return text.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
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
  /network request failed|failed to fetch|fetch failed|timed? ?out|load failed|network/i;
const NOT_FOUND = /not found|already claimed|invalid code|expired/i;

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
