import { describe, expect, it } from "vitest";

import { editFormIsShown } from "./form-open";

describe("editFormIsShown", () => {
  const rendered = [{ id: "a" }, { id: "b" }];

  it("is open only for an item that is rendered", () => {
    expect(editFormIsShown("a", rendered)).toBe(true);
    expect(editFormIsShown("b", rendered)).toBe(true);
  });

  it("is not open when nothing is being edited", () => {
    expect(editFormIsShown(null, rendered)).toBe(false);
    expect(editFormIsShown(undefined, rendered)).toBe(false);
  });

  it("is not open when the item was filtered out or the list became empty", () => {
    expect(editFormIsShown("c", rendered)).toBe(false);
    expect(editFormIsShown("a", [])).toBe(false);
    expect(editFormIsShown("a", rendered.slice(1))).toBe(false);
  });

  it("an empty-string id is still an id, not 'nothing'", () => {
    expect(editFormIsShown("", [{ id: "" }])).toBe(true);
    expect(editFormIsShown("", rendered)).toBe(false);
  });
});
