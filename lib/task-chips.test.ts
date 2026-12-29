import { describe, expect, it, vi } from "vitest";

import { taskChips } from "./task-chips";

// Hours and shifts are hidden (lib/shift-section.ts). ON here keeps their rules
// tested for the day they come back; shift-section.test.ts tests them off.
vi.mock("./shift-section", () => ({ SHIFT_SECTION_ENABLED: true }));

describe("taskChips", () => {
  it("maps each status to the drawn colour", () => {
    expect(taskChips("todo")).toEqual([{ variant: "green", key: "today.chipToday" }]);
    expect(taskChips("in_progress")).toEqual([{ variant: "green", key: "task.doing" }]);
    expect(taskChips("done")).toEqual([{ variant: "green", key: "task.done" }]);
    expect(taskChips("blocked")).toEqual([{ variant: "rose", key: "task.onHold" }]);
    expect(taskChips("cancelled")).toEqual([{ variant: "grey", key: "task.cancelled" }]);
  });

  it("adds the apricot after-hours chip only to a task still to do", () => {
    expect(taskChips("todo", true).map((c) => c.variant)).toEqual(["green", "apricot"]);
    expect(taskChips("blocked", true).map((c) => c.variant)).toEqual(["rose", "apricot"]);
    expect(taskChips("done", true)).toHaveLength(1);
    expect(taskChips("cancelled", true)).toHaveLength(1);
  });

  it("an unknown, empty or wrong-typed status gets no status chip and does not throw", () => {
    expect(taskChips("weird")).toEqual([]);
    expect(taskChips("")).toEqual([]);
    expect(taskChips(undefined as never)).toEqual([]);
    expect(taskChips(null as never, true).map((c) => c.key)).toEqual(["today.chipAfterHours"]);
  });

  it("an after-hours value that is not true is ignored", () => {
    expect(taskChips("todo", "yes" as never)).toHaveLength(1);
  });
});
