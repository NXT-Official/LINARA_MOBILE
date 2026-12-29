import type { MessageKey } from "./i18n/instance";
import { SHIFT_SECTION_ENABLED } from "./shift-section";

export type ChipVariant = "green" | "apricot" | "grey" | "rose";

export interface TaskChipSpec {
  variant: ChipVariant;
  key: MessageKey;
}

/**
 * The labels on a task (member reference page 9): green for a task of today
 * and for its progress, apricot for something that needs a look (sent after
 * hours), grey for what is over or called off, rose for "On hold". Only what
 * the data supports: "Event prep", "Running low" and "Every day" need fields a
 * member's task does not have yet. An unknown status gets no chip.
 */
export function taskChips(status: string, afterHours = false): TaskChipSpec[] {
  const main: TaskChipSpec | null =
    status === "todo"
      ? { variant: "green", key: "today.chipToday" }
      : status === "in_progress"
        ? { variant: "green", key: "task.doing" }
        : status === "done"
          ? { variant: "green", key: "task.done" }
          : status === "blocked"
            ? { variant: "rose", key: "task.onHold" }
            : status === "cancelled"
              ? { variant: "grey", key: "task.cancelled" }
              : null;
  const chips = main ? [main] : [];
  if (SHIFT_SECTION_ENABLED && afterHours === true && status !== "done" && status !== "cancelled") {
    chips.push({ variant: "apricot", key: "today.chipAfterHours" });
  }
  return chips;
}
