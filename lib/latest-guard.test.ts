import { describe, expect, it } from "vitest";

import { createLatestGuard } from "./latest-guard";

describe("createLatestGuard", () => {
  it("the only request in flight is current", () => {
    const g = createLatestGuard();
    expect(g.isCurrent(g.begin())).toBe(true);
  });

  it("a newer request makes the older answer stale", () => {
    const g = createLatestGuard();
    const first = g.begin();
    const second = g.begin();
    expect(g.isCurrent(first)).toBe(false);
    expect(g.isCurrent(second)).toBe(true);
  });

  it("an answer after the screen was left is stale", () => {
    const g = createLatestGuard();
    const t = g.begin();
    g.dispose();
    expect(g.isCurrent(t)).toBe(false);
    // and so is a request begun while gone
    expect(g.isCurrent(g.begin())).toBe(false);
  });

  it("a revived screen can ask again, but the ticket from before stays stale", () => {
    const g = createLatestGuard();
    const old = g.begin();
    g.dispose();
    g.revive();
    expect(g.isCurrent(old)).toBe(false);
    const fresh = g.begin();
    expect(g.isCurrent(old)).toBe(false);
    expect(g.isCurrent(fresh)).toBe(true);
  });

  it("a ticket that was never issued is never current", () => {
    const g = createLatestGuard();
    expect(g.isCurrent(0)).toBe(false);
    expect(g.isCurrent(5)).toBe(false);
  });
});
