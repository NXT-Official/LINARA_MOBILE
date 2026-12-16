/**
 * Tells whether an answer that arrives after an `await` still matters. Each
 * request takes a ticket with `begin()`; its answer may act only while
 * `isCurrent(ticket)` holds: no newer request has begun, and the screen that
 * asked is still mounted (`dispose()` is called on unmount). A stale answer
 * must neither set an error nor navigate.
 */
export function createLatestGuard() {
  let latest = 0;
  let disposed = false;
  return {
    /** A new request starts; every earlier ticket goes stale. */
    begin(): number {
      latest += 1;
      return latest;
    },
    isCurrent(ticket: number): boolean {
      return !disposed && ticket > 0 && ticket === latest;
    },
    /** The screen is gone (or about to be): nothing issued so far may act. */
    dispose(): void {
      disposed = true;
    },
    /**
     * The screen is mounted (again, as strict-mode effects do): requests can
     * act, but anything issued before stays stale.
     */
    revive(): void {
      disposed = false;
      latest += 1;
    },
  };
}
