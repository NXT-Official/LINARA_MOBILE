import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, isAuthRetryableFetchError } from "@supabase/supabase-js";

import {
  AUTH_REQUEST_TIMEOUT_MS,
  kindWithFallback,
  LoginError,
  loginFailure,
  readyScript,
  withAuthTimeout,
} from "./login-failure";
import { RequestTimeoutError } from "./request-timeout";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const never = () => new Promise<never>(() => {});
const settle = (p: Promise<unknown>) =>
  p.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );

describe("loginFailure", () => {
  it("asks for internet only when the internet is the problem", () => {
    expect(loginFailure(new RequestTimeoutError())).toMatchObject({
      code: "LGN-TIMEOUT",
      noInternet: true,
    });
    expect(loginFailure(new LoginError("x", "LGN-OFFLINE", "status 0"))).toMatchObject({
      code: "LGN-OFFLINE",
      detail: "status 0",
      noInternet: true,
    });
    for (const err of [
      new LoginError("x", "LGN-SERVER"),
      new Error("Wrong email or password"),
      "junk",
      null,
      undefined,
    ])
      expect(loginFailure(err).noInternet).toBe(false);
  });
});

describe("withAuthTimeout", () => {
  it.each(["token?grant_type=password", "token?grant_type=refresh_token", "user", "logout"])(
    "gives up on a %s request that never answers",
    async (path) => {
      const out = settle(withAuthTimeout(never as never)(`https://x.co/auth/v1/${path}`));
      await vi.advanceTimersByTimeAsync(AUTH_REQUEST_TIMEOUT_MS);
      expect(await out).toEqual({ error: expect.any(RequestTimeoutError) });
    },
  );

  it.each([
    "https://x.co/auth/v1/signup",
    "https://x.co/auth/v1/recover",
    "https://x.co/rest/v1/tickets",
    "https://x.co/storage/v1/object/photos/token",
  ])("leaves %s alone", async (url) => {
    const base = vi.fn(async () => "ok");
    await withAuthTimeout(base as never)(url, { method: "POST" });
    expect(base).toHaveBeenCalledWith(url, { method: "POST" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reads the address from a URL and a Request too", async () => {
    for (const input of [
      new URL("https://x.co/auth/v1/user"),
      new Request("https://x.co/auth/v1/user"),
    ]) {
      const out = settle(withAuthTimeout(never as never)(input));
      await vi.advanceTimersByTimeAsync(AUTH_REQUEST_TIMEOUT_MS);
      expect(await out).toHaveProperty("error");
    }
  });

  it("frees a real Supabase sign-in that hangs, as a connection error", async () => {
    const client = createClient("https://x.co", "key", {
      global: { fetch: withAuthTimeout(never as never) },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const out = client.auth.signInWithPassword({ email: "a@b.co", password: "x" });
    await vi.advanceTimersByTimeAsync(AUTH_REQUEST_TIMEOUT_MS);
    const { error } = await out;
    expect(isAuthRetryableFetchError(error)).toBe(true);
    expect(error?.status).toBe(0);
  });
});

describe("kindWithFallback", () => {
  const saved = (kind: "manager" | "helper" | null) => vi.fn(async () => kind);

  it("keeps a manager a manager when the check hangs", async () => {
    const save = vi.fn(async () => {});
    const out = settle(kindWithFallback({ fetchKind: never, readSaved: saved("manager"), save }));
    await vi.advanceTimersByTimeAsync(AUTH_REQUEST_TIMEOUT_MS);
    expect(await out).toEqual({ value: "manager" });
    expect(save).not.toHaveBeenCalled();
  });

  it("fails, rather than guessing, when nothing was saved or storage is broken", async () => {
    const fetchKind = () => Promise.reject(new Error("offline"));
    const save = async () => {};
    for (const readSaved of [saved(null), () => Promise.reject(new Error("disk"))])
      expect(await settle(kindWithFallback({ fetchKind, readSaved, save }))).toEqual({
        error: new Error("offline"),
      });
  });

  it("believes the server over the phone, and survives a failed save", async () => {
    const deps = { readSaved: saved("manager"), save: () => Promise.reject(new Error("full")) };
    expect(await kindWithFallback({ ...deps, fetchKind: async () => "helper" as const })).toBe(
      "helper",
    );
    expect(await kindWithFallback({ ...deps, fetchKind: async () => null })).toBeNull();
  });
});

describe("readyScript", () => {
  function page(state: { token?: string; busy?: boolean; text?: string; loading?: boolean }) {
    const posted: string[] = [];
    const doc = {
      readyState: state.loading ? "loading" : "complete",
      body: { textContent: state.text ?? "Today" },
      querySelector: () => (state.busy ? {} : null),
    };
    const win = {
      localStorage: { getItem: () => state.token ?? null },
      ReactNativeWebView: { postMessage: (m: string) => posted.push(m) },
    };
    new Function("window", "document", readyScript("tok"))(win, doc);
    return { posted, state, doc };
  }

  it("says ready once, when a signed-in page has settled", () => {
    const { posted } = page({ token: "t" });
    vi.advanceTimersByTime(3000);
    expect(posted).toEqual(['{"type":"ready"}']);
  });

  it.each([
    ["the session is still being checked", { token: "t", busy: true }],
    ["the page threw the session away", {}],
    ["the page is blank", { token: "t", text: "  " }],
    ["the page is still loading", { token: "t", loading: true }],
  ])("stays silent while %s", (_, state) => {
    const { posted } = page(state);
    vi.advanceTimersByTime(60_000);
    expect(posted).toEqual([]);
  });
});
