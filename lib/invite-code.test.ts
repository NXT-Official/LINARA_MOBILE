import { describe, expect, it } from "vitest";

import {
  INVITE_CODE_LENGTH,
  cleanInviteCodeInput,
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

  it("expired and unknown are the same outcome, however the database words it", () => {
    expect(inviteLookupOutcome(null, "Invitation code not found")).toBe("unknown");
    expect(inviteLookupOutcome(null, "Invitation code not found or already claimed")).toBe(
      "unknown",
    );
    expect(inviteLookupOutcome(null, "Invalid code or already claimed")).toBe("unknown");
    expect(inviteLookupOutcome(undefined, "Invitation code expired")).toBe("unknown");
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
