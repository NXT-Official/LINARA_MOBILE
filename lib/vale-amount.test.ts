import { describe, expect, it } from "vitest";

import { VALE_MAX, validateValeAmount } from "./vale-amount";

describe("validateValeAmount", () => {
  it("the limit is 100,000 pesos", () => {
    expect(VALE_MAX).toBe(100000);
  });

  it("accepts amounts above 0 up to the limit, however typed", () => {
    for (const s of [
      "0.01",
      "1",
      "500",
      "₱500",
      " 500 ",
      "1,500",
      "99,999.99",
      "100000",
      "100000.00",
      "100,000",
      "₱100,000",
      "100 000",
      "000100000",
    ]) {
      expect([s, validateValeAmount(s)]).toEqual([s, "ok"]);
    }
  });

  it("empty or blank is empty", () => {
    for (const s of ["", " ", "   ", "\t\n"]) {
      expect([s, validateValeAmount(s)]).toEqual([s, "empty"]);
    }
  });

  it("not an amount is not_a_number, never ok", () => {
    for (const s of [
      "-5",
      "+500",
      "abc",
      "NaN",
      "Infinity",
      "-Infinity",
      "1e5",
      "1e9",
      "0x10",
      "1.2.3",
      "₱",
      "١٠٠",
      "１００",
      "12a",
    ]) {
      expect([s, validateValeAmount(s)]).toEqual([s, "not_a_number"]);
    }
  });

  it("zero and amounts below a centavo are too_small", () => {
    for (const s of ["0", "0.0", "0.00", ".0", "0.004", "0.009", "0,0"]) {
      expect([s, validateValeAmount(s)]).toEqual([s, "too_small"]);
    }
  });

  it("anything above 100,000 is too_large, including absurd digit strings", () => {
    for (const s of [
      "100000.01",
      "100,001",
      "100001",
      "999999999",
      "9".repeat(400),
      "1" + "0".repeat(5000),
      "1" + "0".repeat(400) + ".5",
    ]) {
      expect([s.slice(0, 12), validateValeAmount(s)]).toEqual([s.slice(0, 12), "too_large"]);
    }
  });
});
