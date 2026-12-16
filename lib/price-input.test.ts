import { describe, expect, it } from "vitest";

import { parseAmount } from "./money";
import {
  MAX_PRICE,
  MAX_PRICE_TEXT,
  formatPriceInput,
  priceErrorKey,
  readPrice,
  sanitizePriceInput,
} from "./price-input";

describe("sanitizePriceInput", () => {
  it("drops letters and symbols as they are typed", () => {
    expect(sanitizePriceInput("abc")).toBe("");
    expect(sanitizePriceInput("12a3")).toBe("123");
    expect(sanitizePriceInput("₱1,500.50")).toBe("1,500.50");
    expect(sanitizePriceInput("1e3")).toBe("13");
    expect(sanitizePriceInput("a١٢b٣")).toBe("123");
    expect(sanitizePriceInput("5😀0")).toBe("50");
  });

  it("turns full-width and Arabic-Indic digits into ASCII instead of dropping them", () => {
    expect(sanitizePriceInput("１２０")).toBe("120");
    expect(sanitizePriceInput("１２．５０")).toBe("12.50");
    expect(sanitizePriceInput("１，５００")).toBe("1,500");
    expect(sanitizePriceInput("١٢٠")).toBe("120");
    expect(sanitizePriceInput("۱۲۰")).toBe("120");
    expect(sanitizePriceInput("١٢٫٥")).toBe("12.5");
    expect(sanitizePriceInput("١٬٥٠٠")).toBe("1,500");
    expect(readPrice("１２０")).toEqual({ kind: "ok", value: 120 });
    expect(readPrice("٤٥٫٥٠")).toEqual({ kind: "ok", value: 45.5 });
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
    for (const s of ["abc", "12a", "1e3", "1.2.3", ".", ",", "5-", "1 2 x"]) {
      expect([s, readPrice(s)]).toEqual([s, { kind: "invalid", reason: "notNumber" }]);
    }
  });

  it("refuses a price the column cannot hold, and accepts the largest that fits", () => {
    expect(readPrice("99999999.99")).toEqual({ kind: "ok", value: MAX_PRICE });
    expect(readPrice("100000000")).toEqual({ kind: "invalid", reason: "tooBig" });
    expect(readPrice("9".repeat(20))).toEqual({ kind: "invalid", reason: "tooBig" });
    expect(readPrice("9".repeat(400))).toEqual({ kind: "invalid", reason: "tooBig" });
  });

  it("refuses more than two decimals instead of letting the database round them", () => {
    for (const s of ["1.239", "0.005", "12.345", "1.000", "٤٫٥٠٠", "１．２３９"]) {
      expect([s, readPrice(s)]).toEqual([s, { kind: "invalid", reason: "tooManyDecimals" }]);
    }
    expect(readPrice("1.23")).toEqual({ kind: "ok", value: 1.23 });
    expect(readPrice("1.2")).toEqual({ kind: "ok", value: 1.2 });
    expect(readPrice("1.")).toEqual({ kind: "ok", value: 1 });
  });

  it("gives the same number parseAmount always saved for a valid price", () => {
    for (const s of ["0", "7", "120", "1.5", ".75", "45.50", "1,500", "12,345.5", "₱300"]) {
      expect([s, readPrice(s)]).toEqual([s, { kind: "ok", value: parseAmount(s) }]);
    }
  });
});

describe("priceErrorKey", () => {
  it("each refusal has its own sentence; 'too big' is not the 'enter a number' one", () => {
    expect(priceErrorKey("notNumber")).toBe("pantry.priceInvalid");
    expect(priceErrorKey("negative")).toBe("pantry.priceNegative");
    expect(priceErrorKey("tooBig")).toBe("pantry.priceTooBig");
    expect(priceErrorKey("tooManyDecimals")).toBe("pantry.priceTooManyDecimals");
    const keys = new Set(
      (["notNumber", "negative", "tooBig", "tooManyDecimals"] as const).map(priceErrorKey),
    );
    expect(keys.size).toBe(4);
    expect(MAX_PRICE_TEXT).toBe(MAX_PRICE.toLocaleString("en-US", { minimumFractionDigits: 2 }));
  });
});

describe("formatPriceInput", () => {
  it("shows two decimals and thousands commas", () => {
    expect(formatPriceInput(1500.5)).toBe("1,500.50");
    expect(formatPriceInput(1500)).toBe("1,500.00");
    expect(formatPriceInput(0)).toBe("0.00");
    expect(formatPriceInput(0.5)).toBe("0.50");
    expect(formatPriceInput(999)).toBe("999.00");
    expect(formatPriceInput(1234567.89)).toBe("1,234,567.89");
    expect(formatPriceInput(MAX_PRICE)).toBe(`${MAX_PRICE_TEXT}`);
  });

  it("reads back unchanged, so focus and blur never changes the saved value", () => {
    for (const v of [0, 0.01, 5, 12.3, 999.99, 1000, 1500.5, 99999.1, 1234567.89, MAX_PRICE]) {
      expect(readPrice(formatPriceInput(v))).toEqual({ kind: "ok", value: v });
    }
  });
});
