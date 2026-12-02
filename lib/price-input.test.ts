import { describe, expect, it } from "vitest";

import { parseAmount } from "./money";
import { MAX_PRICE, readPrice, sanitizePriceInput } from "./price-input";

describe("sanitizePriceInput", () => {
  it("drops letters and symbols as they are typed", () => {
    expect(sanitizePriceInput("abc")).toBe("");
    expect(sanitizePriceInput("12a3")).toBe("123");
    expect(sanitizePriceInput("₱1,500.50")).toBe("1,500.50");
    expect(sanitizePriceInput("1e3")).toBe("13");
    expect(sanitizePriceInput("١٢٣")).toBe("");
    expect(sanitizePriceInput("5😀0")).toBe("50");
  });

  it("keeps the minus so a negative can be told so, never turned positive", () => {
    expect(sanitizePriceInput("-50")).toBe("-50");
  });
});

describe("readPrice", () => {
  it("reads plain and decimal-point prices", () => {
    expect(readPrice("120")).toEqual({ kind: "ok", value: 120 });
    expect(readPrice("1.5")).toEqual({ kind: "ok", value: 1.5 });
    expect(readPrice(".75")).toEqual({ kind: "ok", value: 0.75 });
    expect(readPrice("0")).toEqual({ kind: "ok", value: 0 });
    expect(readPrice(" 45.50 ")).toEqual({ kind: "ok", value: 45.5 });
    expect(readPrice("₱ 300")).toEqual({ kind: "ok", value: 300 });
  });

  it("reads a comma as thousands, as before", () => {
    expect(readPrice("1,500")).toEqual({ kind: "ok", value: 1500 });
    expect(readPrice("12,345.5")).toEqual({ kind: "ok", value: 12345.5 });
    expect(readPrice("1,000,000")).toEqual({ kind: "ok", value: 1_000_000 });
  });

  it("refuses a decimal comma instead of saving 10 times the price", () => {
    expect(readPrice("1,5")).toEqual({ kind: "invalid", reason: "notNumber" });
    expect(readPrice("1,50")).toEqual({ kind: "invalid", reason: "notNumber" });
    expect(readPrice("1,2345")).toEqual({ kind: "invalid", reason: "notNumber" });
    expect(readPrice(",5")).toEqual({ kind: "invalid", reason: "notNumber" });
  });

  it("is empty for nothing at all", () => {
    expect(readPrice("")).toEqual({ kind: "empty" });
    expect(readPrice("   ")).toEqual({ kind: "empty" });
    expect(readPrice("₱")).toEqual({ kind: "empty" });
  });

  it("tells a negative from a non-number", () => {
    expect(readPrice("-50")).toEqual({ kind: "invalid", reason: "negative" });
    expect(readPrice("-0.5")).toEqual({ kind: "invalid", reason: "negative" });
    expect(readPrice("-1,500")).toEqual({ kind: "invalid", reason: "negative" });
    expect(readPrice("-")).toEqual({ kind: "invalid", reason: "notNumber" });
    expect(readPrice("--5")).toEqual({ kind: "invalid", reason: "notNumber" });
  });

  it("refuses letters and malformed numbers", () => {
    for (const s of ["abc", "12a", "1e3", "1.2.3", ".", ",", "٣٤", "5-", "1 2 x"]) {
      expect([s, readPrice(s)]).toEqual([s, { kind: "invalid", reason: "notNumber" }]);
    }
  });

  it("refuses a price the column cannot hold, and accepts the largest that fits", () => {
    expect(readPrice("99999999.99")).toEqual({ kind: "ok", value: MAX_PRICE });
    expect(readPrice("100000000")).toEqual({ kind: "invalid", reason: "tooBig" });
    expect(readPrice("9".repeat(20))).toEqual({ kind: "invalid", reason: "tooBig" });
    expect(readPrice("9".repeat(400))).toEqual({ kind: "invalid", reason: "tooBig" });
  });

  it("gives the same number parseAmount always saved for a valid price", () => {
    for (const s of ["0", "7", "120", "1.5", ".75", "45.50", "1,500", "12,345.5", "₱300"]) {
      expect([s, readPrice(s)]).toEqual([s, { kind: "ok", value: parseAmount(s) }]);
    }
  });
});
