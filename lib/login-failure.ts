import { RequestTimeoutError, withTimeout } from "./request-timeout";

/**
 * Login on weak or no internet must end, never spin. This holds the limits,
 * the error codes and the decisions; the popup is lib/no-internet-popup.ts.
 */

/** One auth request (a token, the account, a sign-out). */
export const AUTH_REQUEST_TIMEOUT_MS = 10_000;
/** The whole of Log in, from the tap to an answer. */
export const LOGIN_TIMEOUT_MS = 20_000;
/** The manager's dashboard, from opening it to a signed-in page. */
export const DASHBOARD_TIMEOUT_MS = 30_000;

/** What a tester reads in the logs (and the popup) of a development build. */
export type LoginErrorCode =
  | "LGN-OFFLINE" // the request could not leave the phone
  | "LGN-TIMEOUT" // no answer within LOGIN_TIMEOUT_MS
  | "LGN-SERVER" // reached, but the server is down (5xx)
  | "LGN-ACCOUNT-CHECK" // signed in, but the account's kind could not be read
  | "LGN-REFUSED" // wrong password, unconfirmed email, unfinished set-up
  | "LGN-SESSION-READ" // the saved session could not be read or renewed
  | "LGN-STARTUP-TIMEOUT" // the app could not work out where to open
  | "LGN-DASHBOARD-TIMEOUT" // the dashboard did not settle within DASHBOARD_TIMEOUT_MS
  | "LGN-DASHBOARD-LOAD" // the dashboard's page could not load
  | "LGN-DASHBOARD-HTTP" // the dashboard's server answered 5xx
  | "LGN-DASHBOARD-SESSION"; // the dashboard could not use the session

/** A login step that failed for a known reason, with the words she reads. */
export class LoginError extends Error {
  constructor(
    message: string,
    readonly code: LoginErrorCode,
    /** For the logs only: the status and the raw error. */
    readonly detail = "",
  ) {
    super(message);
    this.name = "LoginError";
  }
}

export interface LoginFailure {
  code: LoginErrorCode;
  detail: string;
  /** Say "Please connect to the internet". */
  noInternet: boolean;
}

/** Why a login attempt failed. Anything unknown is a refusal, never "no internet". */
export function loginFailure(err: unknown): LoginFailure {
  if (err instanceof RequestTimeoutError) {
    return { code: "LGN-TIMEOUT", detail: `${LOGIN_TIMEOUT_MS} ms`, noInternet: true };
  }
  if (err instanceof LoginError) {
    return { code: err.code, detail: err.detail, noInternet: err.code === "LGN-OFFLINE" };
  }
  return {
    code: "LGN-REFUSED",
    detail: err instanceof Error ? err.message : String(err),
    noInternet: false,
  };
}

const TIMED_AUTH_REQUEST = /\/auth\/v1\/(token|user|logout)\b/;

/**
 * Gives Supabase's own auth requests a limit. Android's has none, and a stalled
 * token renewal holds the lock every later session read waits on. Sign-up and
 * reset emails keep their callers' longer limit; data and files are untouched.
 */
export function withAuthTimeout(
  base: typeof fetch,
  ms: number = AUTH_REQUEST_TIMEOUT_MS,
): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : "href" in input ? input.href : (input as Request).url;
    if (!TIMED_AUTH_REQUEST.test(url)) return base(input, init);
    return withTimeout((signal) => base(input, { ...init, signal: init?.signal ?? signal }), ms);
  }) as typeof fetch;
}

/**
 * The account's kind, or the one this phone saved when it can't be checked. A
 * manager opening the app offline used to land on the member's tabs.
 */
export async function kindWithFallback<K extends string>(deps: {
  fetchKind: () => Promise<K | null>;
  readSaved: () => Promise<K | null>;
  save: (kind: K) => Promise<unknown>;
  ms?: number;
}): Promise<K | null> {
  try {
    const kind = await withTimeout(deps.fetchKind, deps.ms ?? AUTH_REQUEST_TIMEOUT_MS);
    if (kind) await deps.save(kind).catch(() => {});
    return kind;
  } catch (err) {
    const saved = await deps.readSaved().catch(() => null);
    if (saved) return saved;
    throw err;
  }
}

/**
 * Runs in the dashboard's page and posts "ready" once it shows a settled page:
 * no session check still under way (../LINARA/src/routes/_app/manager.tsx marks
 * it) and, for a signed-in manager, a session the page has not thrown away.
 */
export function readyScript(tokenKey: string | null): string {
  return `(function () {
  if (window.__linaraReadyWatch) return;
  window.__linaraReadyWatch = setInterval(function () {
    if (document.readyState === "loading" || !document.body) return;
    var key = ${JSON.stringify(tokenKey)};
    if (key && !window.localStorage.getItem(key)) return;
    if (document.querySelector('[data-session-pending], [aria-busy="true"]:empty')) return;
    if (!(document.body.textContent || "").trim()) return;
    clearInterval(window.__linaraReadyWatch);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: "ready" }));
  }, 300);
})();
true;`;
}
