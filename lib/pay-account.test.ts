import { describe, expect, it } from "vitest";

import { payAccountLine } from "./pay-account";

describe("payAccountLine", () => {
  it("groups an 11 digit number 4-3-4 and joins the name with a middle dot", () => {
    expect(payAccountLine("09171234567", "Cristina Aguilar")).toBe(
      "0917 123 4567 · Cristina Aguilar",
    );
  });

  it("only one part: no dangling dot", () => {
    expect(payAccountLine("09171234567", "")).toBe("0917 123 4567");
    expect(payAccountLine("09171234567", "   ")).toBe("0917 123 4567");
    expect(payAccountLine("", "Cristina Aguilar")).toBe("Cristina Aguilar");
    expect(payAccountLine(null, "Cristina Aguilar")).toBe("Cristina Aguilar");
    expect(payAccountLine(undefined, undefined)).toBe("");
    expect(payAccountLine("", "")).toBe("");
  });

  it("an already spaced or dashed number is regrouped, not doubled", () => {
    expect(payAccountLine("0917 123 4567", "A")).toBe("0917 123 4567 · A");
    expect(payAccountLine("0917-123-4567", "A")).toBe("0917 123 4567 · A");
  });

  it("a number that is not 11 digits is shown as it is, never cut up", () => {
    expect(payAccountLine("12345", "A")).toBe("12345 · A");
    expect(payAccountLine("091712345678901", "A")).toBe("091712345678901 · A");
    expect(payAccountLine("not a number", null)).toBe("not a number");
  });

  it("keeps a long name whole (the card wraps it) and unicode intact", () => {
    const long = "María de los Ángeles Fernández de la Cruz y Villanueva ".repeat(5).trim();
    expect(payAccountLine("09171234567", long)).toBe(`0917 123 4567 · ${long}`);
    expect(payAccountLine("09171234567", "李小龍 ・ 日本語")).toBe(
      "0917 123 4567 · 李小龍 ・ 日本語",
    );
  });

  it("trims stray whitespace in the name", () => {
    expect(payAccountLine("09171234567", "  Ana  ")).toBe("0917 123 4567 · Ana");
  });
});
