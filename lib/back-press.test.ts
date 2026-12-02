import { describe, expect, it } from "vitest";

import { backPressAction } from "./back-press";

describe("backPressAction", () => {
  it("closes the form when nothing is in flight", () => {
    expect(backPressAction(false)).toBe("close");
  });

  it("ignores Back (but the hook still consumes it) while a save is in flight", () => {
    expect(backPressAction(true)).toBe("ignore");
  });
});
