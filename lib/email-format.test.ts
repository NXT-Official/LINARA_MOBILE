import { describe, expect, it } from "vitest";

import { isEmailFormat } from "./email-format";

describe("isEmailFormat", () => {
  it("accepts ordinary addresses, with the ends trimmed", () => {
    expect(isEmailFormat("rosa@gmail.com")).toBe(true);
    expect(isEmailFormat("  rosa.santos+linara@mail.example.ph \n")).toBe(true);
    expect(isEmailFormat("mt-nobody@example.invalid")).toBe(true);
  });

  it("refuses the malformed ones the tester typed and the usual typos", () => {
    for (const s of [
      "notanemail",
      "rosa@",
      "@gmail.com",
      "rosa@gmail",
      "rosa@gmail.",
      "rosa gmail.com",
      "ro sa@gmail.com",
      "rosa@gm ail.com",
      "",
      "   ",
      "@",
      ".@.",
    ]) {
      expect([s, isEmailFormat(s)]).toEqual([s, false]);
    }
  });

  it("refuses an address with a space or newline inside", () => {
    expect(isEmailFormat("rosa@gmail.com extra")).toBe(false);
    expect(isEmailFormat("rosa@gmail\n.com")).toBe(false);
  });
});
