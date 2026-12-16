import { describe, expect, it } from "vitest";

import { groupByShelf, isRunningLow, minimumLine, steppedQty } from "./pantry-row";

describe("isRunningLow", () => {
  it("is true only when the count is under a real minimum", () => {
    expect(isRunningLow(2, 6)).toBe(true);
    expect(isRunningLow(6, 6)).toBe(false);
    expect(isRunningLow(7, 6)).toBe(false);
    expect(isRunningLow(0, 6)).toBe(true);
  });
  it("never flags an item with no minimum", () => {
    expect(isRunningLow(0, 0)).toBe(false);
    expect(isRunningLow(0, -3)).toBe(false);
    expect(isRunningLow(-1, 0)).toBe(false);
  });
  it("counts a negative count as under the minimum", () => {
    expect(isRunningLow(-2, 1)).toBe(true);
  });
  it("handles decimals without float noise", () => {
    expect(isRunningLow(1.5, 2)).toBe(true);
    expect(isRunningLow(2.0, 2)).toBe(false);
    expect(isRunningLow(0.1 + 0.2, 0.3)).toBe(false);
    expect(isRunningLow(0.3, 0.1 + 0.2)).toBe(false);
  });
  it("reads numbers the API sent as strings", () => {
    expect(isRunningLow("2", "6")).toBe(true);
    expect(isRunningLow(" 6 ", "6")).toBe(false);
    expect(isRunningLow("2.5", 3)).toBe(true);
  });
  it("does not cry wolf on unknown or junk values", () => {
    expect(isRunningLow(null, 6)).toBe(false);
    expect(isRunningLow(undefined, 6)).toBe(false);
    expect(isRunningLow("", 6)).toBe(false);
    expect(isRunningLow("abc", 6)).toBe(false);
    expect(isRunningLow(NaN, 6)).toBe(false);
    expect(isRunningLow(2, null)).toBe(false);
    expect(isRunningLow(2, "")).toBe(false);
    expect(isRunningLow(2, Infinity)).toBe(false);
    expect(isRunningLow(-Infinity, 6)).toBe(false);
  });
  it("copes with huge numbers", () => {
    expect(isRunningLow(1e15, 1e15 + 2)).toBe(true);
    expect(isRunningLow(Number.MAX_VALUE, Number.MAX_VALUE)).toBe(false);
    expect(isRunningLow(5, Number.MAX_VALUE)).toBe(true);
  });
});

describe("minimumLine", () => {
  it("gives the amount and the unit, singular at exactly one", () => {
    expect(minimumLine(6, "pcs")).toEqual({ amount: "6", unit: "pcs" });
    expect(minimumLine(1, "packs")).toEqual({ amount: "1", unit: "pack" });
    expect(minimumLine(2, "packs")).toEqual({ amount: "2", unit: "packs" });
    expect(minimumLine(1, "boxes")).toEqual({ amount: "1", unit: "box" });
  });
  it("leaves the unit as typed when it is not a known plural", () => {
    expect(minimumLine(1, "kg")).toEqual({ amount: "1", unit: "kg" });
    expect(minimumLine(1, "Sako")).toEqual({ amount: "1", unit: "Sako" });
  });
  it("drops a missing or blank unit", () => {
    expect(minimumLine(6, "")).toEqual({ amount: "6", unit: "" });
    expect(minimumLine(6, "   ")).toEqual({ amount: "6", unit: "" });
    expect(minimumLine(6, null)).toEqual({ amount: "6", unit: "" });
    expect(minimumLine(6, undefined)).toEqual({ amount: "6", unit: "" });
  });
  it("trims the unit and formats decimals and string amounts tidily", () => {
    expect(minimumLine(2.5, " kg ")).toEqual({ amount: "2.5", unit: "kg" });
    expect(minimumLine("6", "pcs")).toEqual({ amount: "6", unit: "pcs" });
    expect(minimumLine(0.1 + 0.2, "kg")).toEqual({ amount: "0.3", unit: "kg" });
  });
  it("is null when there is no minimum to show", () => {
    expect(minimumLine(0, "pcs")).toBeNull();
    expect(minimumLine(-1, "pcs")).toBeNull();
    expect(minimumLine(null, "pcs")).toBeNull();
    expect(minimumLine("x", "pcs")).toBeNull();
    expect(minimumLine(NaN, "pcs")).toBeNull();
    expect(minimumLine(Infinity, "pcs")).toBeNull();
  });
  it("keeps unicode units and huge amounts", () => {
    expect(minimumLine(3, "個")).toEqual({ amount: "3", unit: "個" });
    expect(minimumLine(1e9, "pcs")).toEqual({ amount: "1000000000", unit: "pcs" });
  });
});

describe("steppedQty", () => {
  it("steps by one and clamps at zero", () => {
    expect(steppedQty(2, 1)).toBe(3);
    expect(steppedQty(2, -1)).toBe(1);
    expect(steppedQty(0, -1)).toBe(0);
    expect(steppedQty(-4, 1)).toBe(0);
  });
  it("rounds away float noise", () => {
    expect(steppedQty(0.1, 0.2)).toBe(0.3);
    expect(steppedQty(1.5, 1)).toBe(2.5);
  });
  it("never produces NaN or Infinity", () => {
    expect(steppedQty(NaN, 1)).toBe(1);
    expect(steppedQty(NaN, -1)).toBe(0);
    expect(steppedQty(Infinity, 1)).toBe(1);
    expect(steppedQty(2, NaN)).toBe(2);
  });
  it("stays finite at the top of the range", () => {
    expect(Number.isFinite(steppedQty(Number.MAX_VALUE, 1))).toBe(true);
  });
});

describe("groupByShelf", () => {
  const order = ["Rice", "Fresh", "Baby"];
  it("groups in shelf order, keeps item order, skips empty shelves", () => {
    const items = [
      { id: 1, category: "Baby" },
      { id: 2, category: "Rice" },
      { id: 3, category: "Baby" },
    ];
    expect(groupByShelf(items, order)).toEqual([
      { category: "Rice", items: [{ id: 2, category: "Rice" }] },
      {
        category: "Baby",
        items: [
          { id: 1, category: "Baby" },
          { id: 3, category: "Baby" },
        ],
      },
    ]);
  });
  it("never drops an item on an unknown shelf", () => {
    const out = groupByShelf([{ category: "Mystery" }, { category: "Mystery" }], order);
    expect(out).toEqual([
      { category: "Mystery", items: [{ category: "Mystery" }, { category: "Mystery" }] },
    ]);
  });
  it("is empty for no items", () => {
    expect(groupByShelf([], order)).toEqual([]);
  });
});
