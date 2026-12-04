import { describe, expect, it } from "vitest";

import {
  NOTE_LIMIT,
  canSaveNote,
  clampNote,
  newestFirst,
  noteAtLimit,
  noteCount,
  noteForServer,
} from "./notes";

const len = (s: string) => [...s].length;

describe("noteCount", () => {
  it("counts nothing for empty, null, undefined and non-strings", () => {
    expect(noteCount("")).toBe(0);
    expect(noteCount(null)).toBe(0);
    expect(noteCount(undefined)).toBe(0);
    expect(noteCount(42 as unknown)).toBe(0);
    expect(noteCount({} as unknown)).toBe(0);
  });

  it("counts spaces and newlines like any other character", () => {
    expect(noteCount("   ")).toBe(3);
    expect(noteCount("a\nb")).toBe(3);
  });

  it("counts an emoji as one, not two", () => {
    expect("😀".length).toBe(2);
    expect(noteCount("😀")).toBe(1);
    expect(noteCount("a😀b")).toBe(3);
  });

  it("counts by code point: a combined emoji is its parts", () => {
    // Family: three people joined by two zero-width joiners = 5 code points.
    expect(noteCount("👨‍👩‍👧")).toBe(5);
    // "e" plus a combining accent = 2 code points.
    expect(noteCount("é")).toBe(2);
  });

  it("counts CJK characters one each", () => {
    expect(noteCount("洗衣服要先分白色")).toBe(8);
    expect(noteCount("日本語のメモ")).toBe(6);
  });

  it("counts a lone surrogate as one rather than throwing", () => {
    expect(noteCount("\ud83d")).toBe(1);
  });
});

describe("clampNote", () => {
  it("leaves short, empty and missing input alone", () => {
    expect(clampNote("hello")).toBe("hello");
    expect(clampNote("")).toBe("");
    expect(clampNote(null)).toBe("");
    expect(clampNote(undefined)).toBe("");
    expect(clampNote(7 as unknown)).toBe("");
  });

  it("keeps exactly 500 and cuts 501 to 500", () => {
    const exact = "a".repeat(500);
    expect(clampNote(exact)).toBe(exact);
    expect(noteCount(clampNote(exact + "b"))).toBe(500);
    expect(clampNote(exact + "b")).toBe(exact);
  });

  it("cuts a 10,000 character paste to 500", () => {
    const out = clampNote("x".repeat(10_000));
    expect(out.length).toBe(500);
  });

  it("never splits an emoji at the cut", () => {
    const text = "a".repeat(499) + "😀😀";
    const out = clampNote(text);
    expect(noteCount(out)).toBe(500);
    expect(out.endsWith("😀")).toBe(true);
    expect(out.slice(-2)).toBe("😀");
    // The result is well formed: no lone surrogate at the end.
    expect(out.isWellFormed()).toBe(true);
  });

  it("500 emoji stay 500 emoji, 501 are cut to 500", () => {
    expect(noteCount(clampNote("😀".repeat(500)))).toBe(500);
    expect(clampNote("😀".repeat(501))).toBe("😀".repeat(500));
    expect(clampNote("😀".repeat(501)).length).toBe(1000);
  });

  it("clamps CJK and newlines by the same rule", () => {
    expect(noteCount(clampNote("字".repeat(800)))).toBe(500);
    expect(noteCount(clampNote("line\n".repeat(400)))).toBe(500);
  });

  it("is idempotent", () => {
    const once = clampNote("😀é".repeat(700));
    expect(clampNote(once)).toBe(once);
  });

  it("the limit is 500", () => {
    expect(NOTE_LIMIT).toBe(500);
  });
});

describe("noteAtLimit", () => {
  it("is true at 500 and over, false below and for junk", () => {
    expect(noteAtLimit("a".repeat(499))).toBe(false);
    expect(noteAtLimit("a".repeat(500))).toBe(true);
    expect(noteAtLimit("😀".repeat(500))).toBe(true);
    expect(noteAtLimit(null)).toBe(false);
  });
});

describe("canSaveNote", () => {
  it("is false for empty, spaces, tabs, newlines and junk", () => {
    expect(canSaveNote("")).toBe(false);
    expect(canSaveNote("   ")).toBe(false);
    expect(canSaveNote("\n\t \r\n")).toBe(false);
    expect(canSaveNote(null)).toBe(false);
    expect(canSaveNote(undefined)).toBe(false);
  });

  it("is true for any visible character, including a lone emoji", () => {
    expect(canSaveNote("a")).toBe(true);
    expect(canSaveNote("  a  ")).toBe(true);
    expect(canSaveNote("😀")).toBe(true);
  });
});

describe("noteForServer", () => {
  it("trims and never sends more than 500", () => {
    expect(noteForServer("  hi  ")).toBe("hi");
    expect(len(noteForServer("z".repeat(10_000)))).toBe(500);
    expect(len(noteForServer("   " + "z".repeat(600)))).toBeLessThanOrEqual(500);
  });

  it("is empty for nothing or only spaces", () => {
    expect(noteForServer(null)).toBe("");
    expect(noteForServer("    ")).toBe("");
  });
});

describe("newestFirst", () => {
  const n = (id: string, createdAt: unknown) => ({ id, createdAt: createdAt as string });

  it("puts the latest note on top", () => {
    const out = newestFirst([
      n("old", "2026-11-15T10:00:00Z"),
      n("new", "2026-11-17T20:40:00Z"),
      n("mid", "2026-11-16T09:00:00Z"),
    ]);
    expect(out.map((x) => x.id)).toEqual(["new", "mid", "old"]);
  });

  it("keeps the given order for notes made at the same moment", () => {
    const t = "2026-11-17T20:40:00Z";
    expect(newestFirst([n("a", t), n("b", t), n("c", t)]).map((x) => x.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("puts a note with a missing or broken date last instead of throwing", () => {
    const out = newestFirst([
      n("bad", "not a date"),
      n("none", undefined),
      n("ok", "2026-11-17T20:40:00Z"),
    ]);
    expect(out.map((x) => x.id)).toEqual(["ok", "bad", "none"]);
  });

  it("does not change the list it was given, and copes with empty", () => {
    const input = [n("a", "2026-11-15T10:00:00Z"), n("b", "2026-11-16T10:00:00Z")];
    newestFirst(input);
    expect(input.map((x) => x.id)).toEqual(["a", "b"]);
    expect(newestFirst([])).toEqual([]);
  });
});
