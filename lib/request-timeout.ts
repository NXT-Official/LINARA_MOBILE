/**
 * React Native's Android HTTP client has no timeout of its own, so a request
 * that never answers would hold its screen's lock (a "checking" or "sending"
 * state) forever. `withTimeout` gives a request a limit.
 */

/** How long a single lookup may take before it counts as "no answer". */
export const REQUEST_TIMEOUT_MS = 15_000;

/**
 * How long a multi-step account request (sign in, claim an invite, send a
 * reset link) may take: several round trips, so longer than one lookup.
 */
export const ACCOUNT_REQUEST_TIMEOUT_MS = 30_000;

/** The request did not answer within its limit. */
export class RequestTimeoutError extends Error {
  constructor() {
    super("Request timed out");
    this.name = "RequestTimeoutError";
  }
}

/**
 * Runs `run` with an abort signal and rejects with `RequestTimeoutError` once
 * `ms` has passed. The signal is aborted so a request that honours it stops,
 * and the rejection is raised by the timer itself, so the caller is released
 * even when the signal is ignored (the polyfilled fetch may not honour it).
 * The timer is always cleared, so nothing fires after an answer.
 */
export async function withTimeout<T>(
  run: (signal: AbortSignal) => PromiseLike<T>,
  ms: number = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new RequestTimeoutError());
    }, ms);
  });
  try {
    return await Promise.race([run(controller.signal), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}
