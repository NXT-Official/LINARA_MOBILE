import { describe, expect, it } from "vitest";

import { buildRecordRows, formatMoney, joinRange, livingArrangementKey } from "./record-rows";

describe("formatMoney", () => {
  it("writes whole pesos with thousands separators", () => {
    expect(formatMoney(11000)).toBe("₱11,000");
    expect(formatMoney(999)).toBe("₱999");
    expect(formatMoney(1000)).toBe("₱1,000");
    expect(formatMoney(1234567)).toBe("₱1,234,567");
  });
  it("keeps zero, and never prints negative zero", () => {
    expect(formatMoney(0)).toBe("₱0");
    expect(formatMoney(-0)).toBe("₱0");
    expect(formatMoney(-0.4)).toBe("₱0");
  });
  it("puts the minus before the peso sign", () => {
    expect(formatMoney(-1200)).toBe("-₱1,200");
  });
  it("rounds decimals to the nearest peso", () => {
    expect(formatMoney(9000.5)).toBe("₱9,001");
    expect(formatMoney(9000.49)).toBe("₱9,000");
    expect(formatMoney(-9000.5)).toBe("-₱9,001");
  });
  it("returns null for anything that is not a usable number", () => {
    for (const bad of [null, undefined, NaN, Infinity, -Infinity, "", "  ", "abc", {}, [], true]) {
      expect(formatMoney(bad)).toBeNull();
    }
  });
  it("reads plain numeric strings, with or without separators and the peso sign", () => {
    expect(formatMoney("11000")).toBe("₱11,000");
    expect(formatMoney(" 11,000.60 ")).toBe("₱11,001");
    expect(formatMoney("₱5,000")).toBe("₱5,000");
    expect(formatMoney("-250")).toBe("-₱250");
  });
  it("refuses strings that merely start like a number", () => {
    expect(formatMoney("12abc")).toBeNull();
    expect(formatMoney("0x10")).toBeNull();
    expect(formatMoney("1e3")).toBeNull();
    expect(formatMoney("１２")).toBeNull();
  });
  it("refuses numbers too big to be exact instead of printing an exponent", () => {
    expect(formatMoney(Number.MAX_SAFE_INTEGER)).toBe("₱9,007,199,254,740,991");
    expect(formatMoney(1e21)).toBeNull();
    expect(formatMoney(-1e300)).toBeNull();
  });
});

describe("livingArrangementKey", () => {
  it("maps the two known values", () => {
    expect(livingArrangementKey("live-in")).toBe("record.stayIn");
    expect(livingArrangementKey("live-out")).toBe("record.stayOut");
  });
  it("falls back to not recorded for everything else", () => {
    for (const v of [null, undefined, "", "LIVE-IN", "live in", "stay-in", 1, {}, " live-in"]) {
      expect(livingArrangementKey(v)).toBe("record.hindiNakalagay");
    }
  });
});

describe("joinRange", () => {
  it("joins two ends with an en dash", () => {
    expect(joinRange("7 AM", "7 PM")).toBe("7 AM – 7 PM");
  });
  it("is null when either end is missing or blank", () => {
    expect(joinRange(null, "7 PM")).toBeNull();
    expect(joinRange("7 AM", undefined)).toBeNull();
    expect(joinRange("", "7 PM")).toBeNull();
    expect(joinRange("7 AM", "   ")).toBeNull();
  });
});

describe("buildRecordRows", () => {
  it("keeps order and puts a divider under every row except the last", () => {
    const rows = buildRecordRows([
      { id: "job", label: "Job", value: "Laundry" },
      { id: "rest", label: "Rest day", value: "Sunday" },
      { id: "pay", label: "Monthly pay", value: "₱11,000" },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["job", "rest", "pay"]);
    expect(rows.map((r) => r.divider)).toEqual([true, true, false]);
  });
  it("omits rows with a missing value and fixes the dividers around them", () => {
    const rows = buildRecordRows([
      { id: "a", label: "A", value: "x" },
      { id: "b", label: "B", value: null },
      { id: "c", label: "C", value: undefined },
      { id: "d", label: "D", value: "" },
      { id: "e", label: "E", value: "   " },
      { id: "f", label: "F", value: "y" },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["a", "f"]);
    expect(rows.map((r) => r.divider)).toEqual([true, false]);
  });
  it("never renders the words undefined, null or NaN", () => {
    const rows = buildRecordRows([
      { id: "a", label: "A", value: "undefined" },
      { id: "b", label: "B", value: "null – null" },
      { id: "c", label: "C", value: "₱NaN" },
      { id: "d", label: "D", value: "Nullify the plan" },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["d"]);
  });
  it("drops a row with a blank label", () => {
    expect(buildRecordRows([{ id: "a", label: " ", value: "x" }])).toEqual([]);
  });
  it("trims values and keeps unicode and long text whole", () => {
    const long = "あ".repeat(500);
    const rows = buildRecordRows([
      { id: "a", label: "A", value: "  Plancha ñ  " },
      { id: "b", label: "B", value: long },
    ]);
    expect(rows[0].value).toBe("Plancha ñ");
    expect(rows[1].value).toBe(long);
  });
  it("returns an empty list for no input", () => {
    expect(buildRecordRows([])).toEqual([]);
  });
});
