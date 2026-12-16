import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { REQUEST_TIMEOUT_MS, RequestTimeoutError, withTimeout } from "./request-timeout";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("withTimeout", () => {
  it("passes an answer through and leaves no timer behind", async () => {
    await expect(withTimeout(async () => "ok")).resolves.toBe("ok");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes a failure through and leaves no timer behind", async () => {
    await expect(withTimeout(async () => Promise.reject(new Error("boom")))).rejects.toThrow(
      "boom",
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects after the limit and aborts the signal, even if the request ignores it", async () => {
    let signal: AbortSignal | undefined;
    const pending = withTimeout((s) => {
      signal = s;
      return new Promise<string>(() => {}); // never answers, never looks at the signal
    });
    const outcome = pending.then(
      () => "answered",
      (e) => e,
    );
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal?.aborted).toBe(true);
    expect(await outcome).toBeInstanceOf(RequestTimeoutError);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("limit is 15 seconds", () => {
    expect(REQUEST_TIMEOUT_MS).toBe(15_000);
  });
});
