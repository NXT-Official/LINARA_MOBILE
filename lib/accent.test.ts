import { describe, expect, it } from "vitest";

import { splitAccent } from "./accent";

const join = (s: { before: string; match: string; after: string }) => s.before + s.match + s.after;

describe("splitAccent", () => {
  it("splits around the accent word", () => {
    expect(splitAccent("No tasks yet", "tasks")).toEqual({
      before: "No ",
      match: "tasks",
      after: " yet",
    });
  });

  it("accent at the start and at the end", () => {
    expect(splitAccent("week ahead", "week")).toEqual({
      before: "",
      match: "week",
      after: " ahead",
    });
    expect(splitAccent("Your pay", "pay")).toEqual({ before: "Your ", match: "pay", after: "" });
  });

  it("the whole string can be the accent", () => {
    expect(splitAccent("pay", "pay")).toEqual({ before: "", match: "pay", after: "" });
  });

  it("only the first occurrence of a repeated word is accented", () => {
    expect(splitAccent("pay pay pay", "pay")).toEqual({
      before: "",
      match: "pay",
      after: " pay pay",
    });
  });

  it("a missing accent renders plain: the whole text in `before`", () => {
    expect(splitAccent("My week", "month")).toEqual({ before: "My week", match: "", after: "" });
  });

  it("is case sensitive", () => {
    expect(splitAccent("My Week", "week").match).toBe("");
  });

  it("empty strings never throw and never lose text", () => {
    expect(splitAccent("", "x")).toEqual({ before: "", match: "", after: "" });
    expect(splitAccent("abc", "")).toEqual({ before: "abc", match: "", after: "" });
    expect(splitAccent("", "")).toEqual({ before: "", match: "", after: "" });
  });

  it("junk input (null, undefined, numbers) is treated as empty text", () => {
    expect(splitAccent(undefined as unknown as string, "x").before).toBe("");
    expect(splitAccent("abc", null as unknown as string)).toEqual({
      before: "abc",
      match: "",
      after: "",
    });
    expect(splitAccent(42 as unknown as string, "4").before).toBe("");
  });

  it("unicode and CJK", () => {
    expect(splitAccent("今日のタスク", "タスク")).toEqual({
      before: "今日の",
      match: "タスク",
      after: "",
    });
    expect(splitAccent("Magandang umaga, Niño.", "Niño")).toEqual({
      before: "Magandang umaga, ",
      match: "Niño",
      after: ".",
    });
  });

  it("does not cut an emoji (surrogate pair) in half", () => {
    const pair = "\u{1F600}"; // two UTF-16 units
    const lowHalf = pair.slice(1);
    const out = splitAccent(`a${pair}b`, lowHalf);
    expect(out).toEqual({ before: `a${pair}b`, match: "", after: "" });
    expect(splitAccent(`a${pair}b`, pair).match).toBe(pair);
  });

  it("RTL text keeps logical order: before + match + after is the input", () => {
    const rtl = "مرحبا بالعالم";
    const out = splitAccent(rtl, "بالعالم");
    expect(out.before).toBe("مرحبا ");
    expect(join(out)).toBe(rtl);
  });

  it("always reassembles to the input", () => {
    for (const [t, a] of [
      ["Good morning, Cristina.", "Cristina"],
      ["aaa", "aa"],
      ["a.b", "."],
      ["x", "xyz"],
    ] as const)
      expect(join(splitAccent(t, a))).toBe(t);
  });

  it("treats the accent as text, not a pattern", () => {
    expect(splitAccent("cost (a+b)", "(a+b)").match).toBe("(a+b)");
    expect(splitAccent("any thing", ".").match).toBe("");
  });
});
