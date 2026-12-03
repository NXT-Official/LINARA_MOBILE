import { describe, expect, it } from "vitest";

import { stepsOf, toggleStep, withDone } from "./task-steps";

const sop = (over: Partial<{ id: string; steps: unknown; description: unknown }> = {}) => ({
  id: "sop1",
  title: "Laundry",
  description: "",
  steps: [] as string[],
  ...over,
});

describe("stepsOf", () => {
  it("is nothing without a standard", () => {
    expect(stepsOf(null)).toEqual([]);
    expect(stepsOf(undefined)).toEqual([]);
  });

  it("lists the saved steps in order with stable ids", () => {
    expect(stepsOf(sop({ steps: ["Separate the whites", "Wash the whites"] }))).toEqual([
      { id: "sop1-0", label: "Separate the whites" },
      { id: "sop1-1", label: "Wash the whites" },
    ]);
  });

  it("trims, and drops empty, spaces-only and non-string steps without moving ids", () => {
    const out = stepsOf(sop({ steps: ["  a  ", "", "   ", null, 5, "b"] }));
    expect(out).toEqual([
      { id: "sop1-0", label: "a" },
      { id: "sop1-5", label: "b" },
    ]);
  });

  it("falls back to the description's lines when there are no steps", () => {
    expect(stepsOf(sop({ description: "one\n\n  two  \r\nthree" }))).toEqual([
      { id: "sop1-d0", label: "one" },
      { id: "sop1-d1", label: "two" },
      { id: "sop1-d2", label: "three" },
    ]);
  });

  it("steps win over the description", () => {
    expect(stepsOf(sop({ steps: ["x"], description: "y" }))).toEqual([
      { id: "sop1-0", label: "x" },
    ]);
  });

  it("survives a missing or wrong-typed steps and description", () => {
    expect(stepsOf(sop({ steps: undefined, description: undefined }))).toEqual([]);
    expect(stepsOf(sop({ steps: "not a list", description: 4 }))).toEqual([]);
  });

  it("keeps unicode and very long steps whole", () => {
    const long = "洗".repeat(2000);
    expect(stepsOf(sop({ steps: ["😀 whites", long] })).map((s) => s.label)).toEqual([
      "😀 whites",
      long,
    ]);
  });
});

describe("toggleStep and withDone", () => {
  it("ticks and unticks one step without touching the others", () => {
    expect(toggleStep([], "a")).toEqual(["a"]);
    expect(toggleStep(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleStep(["a"], "b")).toEqual(["a", "b"]);
  });

  it("does not change the list it was given", () => {
    const done = ["a"];
    toggleStep(done, "b");
    expect(done).toEqual(["a"]);
  });

  it("two quick ticks of the same step end where they started", () => {
    expect(toggleStep(toggleStep([], "a"), "a")).toEqual([]);
  });

  it("marks done steps, and ignores ids that are no longer steps", () => {
    const steps = [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ];
    expect(withDone(steps, ["b", "gone"])).toEqual([
      { id: "a", label: "A", done: false },
      { id: "b", label: "B", done: true },
    ]);
    expect(withDone([], ["a"])).toEqual([]);
  });
});
