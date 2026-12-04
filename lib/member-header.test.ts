import { describe, expect, it } from "vitest";

import { greetingParts, householdLine, initialsOf, livingKey } from "./member-header";

describe("initialsOf", () => {
  it("is the first letters of the first and last word, in capitals", () => {
    expect(initialsOf("Cristina Aguilar")).toBe("CA");
    expect(initialsOf("cristina aguilar")).toBe("CA");
  });

  it("one word gives one letter", () => {
    expect(initialsOf("Cristina")).toBe("C");
    expect(initialsOf("cristina")).toBe("C");
  });

  it("many words give the first and the last, not the middle", () => {
    expect(initialsOf("Maria de la Cruz")).toBe("MC");
    expect(initialsOf("a b c d e f")).toBe("AF");
  });

  it("ignores extra spaces, tabs and new lines around and between words", () => {
    expect(initialsOf("   maria    de   la  cruz  ")).toBe("MC");
    expect(initialsOf("\tAna\n\nLee\t")).toBe("AL");
  });

  it("empty, blank or missing is a question mark", () => {
    expect(initialsOf("")).toBe("?");
    expect(initialsOf("   ")).toBe("?");
    expect(initialsOf(null)).toBe("?");
    expect(initialsOf(undefined)).toBe("?");
    expect(initialsOf(42 as unknown as string)).toBe("?");
  });

  it("emoji and punctuation are not initials", () => {
    expect(initialsOf("😀")).toBe("?");
    expect(initialsOf("---")).toBe("?");
    expect(initialsOf("😀 Anna")).toBe("A");
    expect(initialsOf("Anna 😀")).toBe("A");
    expect(initialsOf("(Ana) -Lee-")).toBe("AL");
  });

  it("CJK names give a whole character, never half of a surrogate pair", () => {
    expect(initialsOf("王小明")).toBe("王");
    expect(initialsOf("王 小明")).toBe("王小");
    expect(initialsOf("𠮷野 家")).toBe("𠮷家");
  });

  it("accented letters stay whole and are capitalised", () => {
    expect(initialsOf("ñandú óscar")).toBe("ÑÓ");
  });

  it("a letter that capitalises to two still gives one", () => {
    expect(initialsOf("ßeta")).toBe("S");
  });

  it("digits count, so a name like '007 Bond' does not vanish", () => {
    expect(initialsOf("007 Bond")).toBe("0B");
  });

  it("a very long name is still two letters, and quick", () => {
    const name = Array.from({ length: 50_000 }, (_, i) => `n${i}`).join(" ");
    const started = Date.now();
    expect(initialsOf(name)).toBe("NN");
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("householdLine", () => {
  it("joins job and living arrangement with ' · '", () => {
    expect(householdLine("Laundry", "Stay-out")).toBe("Laundry · Stay-out");
  });

  it("omits a missing half without a dangling dot", () => {
    expect(householdLine("Laundry", null)).toBe("Laundry");
    expect(householdLine(undefined, "Stay-in")).toBe("Stay-in");
    expect(householdLine("Cook", "")).toBe("Cook");
    expect(householdLine("   ", "Stay-in")).toBe("Stay-in");
  });

  it("both missing is an empty line", () => {
    expect(householdLine(null, null)).toBe("");
    expect(householdLine("", "  ")).toBe("");
    expect(householdLine(undefined, undefined)).toBe("");
  });

  it("trims each half", () => {
    expect(householdLine("  Cook ", " Stay-in  ")).toBe("Cook · Stay-in");
  });

  it("never starts or ends with the separator", () => {
    for (const [a, b] of [
      ["x", null],
      [null, "x"],
      ["x", "y"],
      [null, null],
    ] as const) {
      const line = householdLine(a, b);
      expect(line.startsWith("·")).toBe(false);
      expect(line.endsWith("·")).toBe(false);
      expect(line.startsWith(" ")).toBe(false);
      expect(line.endsWith(" ")).toBe(false);
    }
  });
});

describe("livingKey", () => {
  it("maps the two stored arrangements to their message keys", () => {
    expect(livingKey("live-in")).toBe("shell.livingIn");
    expect(livingKey("live-out")).toBe("shell.livingOut");
  });

  it("anything else is no label, never a guess", () => {
    expect(livingKey(null)).toBeNull();
    expect(livingKey(undefined)).toBeNull();
    expect(livingKey("")).toBeNull();
    expect(livingKey("Live-In")).toBeNull();
    expect(livingKey("live_in")).toBeNull();
    expect(livingKey("other")).toBeNull();
  });
});

describe("greetingParts", () => {
  it("puts the first name last, with a full stop", () => {
    expect(greetingParts("Good morning", "Cristina")).toEqual({
      before: "Good morning, ",
      name: "Cristina",
      after: ".",
    });
  });

  it("no name is just the greeting and a full stop", () => {
    expect(greetingParts("Good morning", "")).toEqual({
      before: "Good morning",
      name: "",
      after: ".",
    });
    expect(greetingParts("Good morning", null)).toEqual({
      before: "Good morning",
      name: "",
      after: ".",
    });
    expect(greetingParts("Good morning", "   ").name).toBe("");
  });

  it("trims the name", () => {
    expect(greetingParts("Good evening", "  Ana ").name).toBe("Ana");
  });

  it("a name that is also a word of the greeting is still the name at the end", () => {
    const p = greetingParts("Good morning", "Good");
    expect(p.before).toBe("Good morning, ");
    expect(p.name).toBe("Good");
    expect(p.before + p.name + p.after).toBe("Good morning, Good.");
  });

  it("no greeting and no name is empty, not a lone full stop", () => {
    expect(greetingParts("", "")).toEqual({ before: "", name: "", after: "" });
  });

  it("no greeting still greets by name", () => {
    expect(greetingParts("", "Ana")).toEqual({ before: "", name: "Ana", after: "." });
  });
});
