import { describe, expect, it } from "vitest";

import {
  INVITE_CODE_LENGTH,
  cleanInviteCodeInput,
  inviteCodeFromInput,
  inviteFailureKey,
  inviteLookupOutcome,
  isInviteCodeLength,
} from "./invite-code";

const ROW = { id: "h1", name: "Rosa" };

describe("inviteLookupOutcome", () => {
  it("found: a row came back", () => {
    expect(inviteLookupOutcome(ROW)).toBe("found");
    expect(inviteLookupOutcome(ROW, null)).toBe("found");
    expect(inviteLookupOutcome(ROW, "")).toBe("found");
  });

  it("unknown: no row, with no error (also how an expired code answers)", () => {
    expect(inviteLookupOutcome(null)).toBe("unknown");
    expect(inviteLookupOutcome(undefined)).toBe("unknown");
  });

  it("an expired session or token is no answer about the code: retry, never 'unknown code'", () => {
    for (const m of [
      "JWT expired",
      "jwt expired",
      "Session expired",
      "Token has expired or is invalid",
      "Not authenticated",
      "Invitation code expired",
      "canceling statement due to statement timeout",
    ]) {
      expect([m, inviteLookupOutcome(null, m)]).toEqual([m, "network"]);
    }
  });

  it("an aborted request (the 15 s limit) is the network outcome", () => {
    expect(inviteLookupOutcome(null, "AbortError: Aborted")).toBe("network");
    expect(inviteLookupOutcome(null, "signal is aborted without reason")).toBe("network");
  });

  it("only the database's own wording is a wrong code", () => {
    expect(inviteLookupOutcome(null, "Invitation code not found.")).toBe("unknown");
    expect(inviteLookupOutcome(null, "Something not found in the cache")).toBe("network");
  });

  it("expired and unknown are the same outcome, however the database words it", () => {
    expect(inviteLookupOutcome(null, "Invitation code not found")).toBe("unknown");
    expect(inviteLookupOutcome(null, "Invitation code not found or already claimed")).toBe(
      "unknown",
    );
    expect(inviteLookupOutcome(null, "Invalid code or already claimed")).toBe("unknown");
  });

  it("an error beats a stray row: never move on with a failed lookup", () => {
    expect(inviteLookupOutcome(ROW, "Invitation code not found")).toBe("unknown");
    expect(inviteLookupOutcome(ROW, "TypeError: Network request failed")).toBe("network");
  });

  it("network: no answer is not a wrong code", () => {
    for (const m of [
      "TypeError: Network request failed",
      "Failed to fetch",
      "fetch failed: java.net.UnknownHostException",
      "Request timed out",
      "timeout",
      "Load failed",
    ]) {
      expect([m, inviteLookupOutcome(null, m)]).toEqual([m, "network"]);
    }
  });

  it("any other server error is not judged a wrong code either", () => {
    expect(inviteLookupOutcome(null, "permission denied for function lookup_pending_invite")).toBe(
      "network",
    );
    expect(inviteLookupOutcome(null, "internal server error")).toBe("network");
  });
});

describe("inviteFailureKey", () => {
  it("unknown shows the not-found sentence, network the can't-reach one", () => {
    expect(inviteFailureKey("unknown")).toBe("review.notFound");
    expect(inviteFailureKey("network")).toBe("serviceError.unreachable");
  });
});

describe("cleanInviteCodeInput", () => {
  it("upper-cases and drops spaces and symbols", () => {
    expect(cleanInviteCodeInput("ab c 12")).toBe("ABC12");
    expect(cleanInviteCodeInput(" zz9q7x ")).toBe("ZZ9Q7X");
    expect(cleanInviteCodeInput("ab-12_!😀")).toBe("AB12");
    expect(cleanInviteCodeInput("​ab​")).toBe("AB");
    expect(cleanInviteCodeInput("   ")).toBe("");
  });

  it("turns full-width letters and digits into ASCII instead of dropping them", () => {
    expect(cleanInviteCodeInput("ｋ７Ｐ２ＱＸ")).toBe("K7P2QX");
    expect(cleanInviteCodeInput("ＡＢＣ　１２")).toBe("ABC12");
  });
});

describe("inviteCodeFromInput", () => {
  it("a bare or partly typed code is its cleaned characters, at most six", () => {
    expect(inviteCodeFromInput("k7p")).toBe("K7P");
    expect(inviteCodeFromInput("K7P2QX")).toBe("K7P2QX");
    expect(inviteCodeFromInput("ab c 12")).toBe("ABC12");
    expect(inviteCodeFromInput("K7P2QXA")).toBe("K7P2QX");
    expect(inviteCodeFromInput("")).toBe("");
  });

  it("takes the one code-shaped run from a paste with words around it", () => {
    expect(inviteCodeFromInput("Code: K7P2QX")).toBe("K7P2QX");
    expect(inviteCodeFromInput("your code is k7p2qx.")).toBe("K7P2QX");
    expect(inviteCodeFromInput("(K7P2QX)")).toBe("K7P2QX");
    expect(inviteCodeFromInput("Ｃｏｄｅ： Ｋ７Ｐ２ＱＸ")).toBe("K7P2QX");
  });

  it("falls back to the first six cleaned characters when there is no run or more than one", () => {
    // "Code" alone is 4 characters: no run.
    expect(inviteCodeFromInput("Code: K7P")).toBe("CODEK7");
    // two candidates: ambiguous
    expect(inviteCodeFromInput("K7P2QX or M4N8RT")).toBe("K7P2QX");
    expect(inviteCodeFromInput("M4N8RT then K7P2QX")).toBe("M4N8RT");
    // a six-letter word is a candidate too ("THANKS"), so this is ambiguous as well
    expect(inviteCodeFromInput("k7p2qx, thanks")).toBe("K7P2QX");
    expect(inviteCodeFromInput("code k7p2qx thanks")).toBe("CODEK7");
    // a run glued to other letters is not bounded
    expect(inviteCodeFromInput("XK7P2QXY")).toBe("XK7P2Q");
    // I, O, 0, 1 are not in the alphabet, so this is not a run
    expect(inviteCodeFromInput("Code: K0P1QX")).toBe("CODEK0");
  });
});

describe("isInviteCodeLength", () => {
  it("only six", () => {
    expect(INVITE_CODE_LENGTH).toBe(6);
    expect(isInviteCodeLength("ABC12")).toBe(false);
    expect(isInviteCodeLength("ABC123")).toBe(true);
    expect(isInviteCodeLength("ABC1234")).toBe(false);
    expect(isInviteCodeLength("")).toBe(false);
  });
});
