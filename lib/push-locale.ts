import type { Locale } from "./i18n/locales";
import { REQUEST_TIMEOUT_MS, withTimeout } from "./request-timeout";

/**
 * Tells the server which language to write her pushes in
 * (../LINARA/supabase/add-push-locale.sql). Pure: the Supabase rpc and the
 * stored token come in from lib/notifications.ts, so this is tested without
 * a phone.
 *
 * - register(): the sign-in registration, with her language.
 * - languageChanged(): she switched language. Only re-sends when this phone
 *   already has a token stored, so it never asks for notification permission
 *   or fetches a token itself.
 * - run(): anything else that must not overlap these (sign-out's unregister).
 *
 * Every call goes through one queue, in the order made, so quick switches
 * whose answers come back out of order still leave the server on the last
 * language, and a sign-out never runs before a re-send queued ahead of it.
 *
 * A server without add-push-locale.sql answers PGRST202 to the 3-argument
 * call; the call is made once more without p_locale, as installed builds do,
 * and her pushes stay Filipino until the SQL is applied.
 *
 * Each call has a time limit (Android's HTTP client has none), so one request
 * that never answers can't hold the queue, and with it sign-out, forever.
 */

/** The server's codes. The app calls Filipino "tl"; the server, "fil". */
export type ServerLocale = "en" | "fil" | "es" | "zh-CN" | "ja";

export function toServerLocale(locale: Locale): ServerLocale {
  return locale === "tl" ? "fil" : locale;
}

export type RpcError = { code?: string; message: string };

export type Rpc = (
  fn: "register_push_token",
  args: Record<string, string>,
  signal: AbortSignal,
) => PromiseLike<{ error: RpcError | null }>;

/** The 3-argument function isn't on the server (yet). */
export function isMissingRpc(error: RpcError | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "PGRST202" || error.code === "42883") return true;
  return /could not find the function|function .*does not exist/i.test(error.message ?? "");
}

export function createPushRegistrar(deps: {
  rpc: Rpc;
  platform: "ios" | "android";
  /** The token this phone last registered (AsyncStorage), or null. */
  storedToken: () => Promise<string | null>;
  timeoutMs?: number;
}) {
  const call = (args: Record<string, string>) =>
    withTimeout(
      (signal) => deps.rpc("register_push_token", args, signal),
      deps.timeoutMs ?? REQUEST_TIMEOUT_MS,
    );
  let queue: Promise<unknown> = Promise.resolve();
  /** "<token>|<locale>" last accepted by the server, this session. */
  let lastSent: string | null = null;

  function run<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);
    queue = next.catch(() => {});
    return next;
  }

  async function send(token: string, locale: Locale): Promise<void> {
    const p_locale = toServerLocale(locale);
    const base = { p_token: token, p_platform: deps.platform };
    let { error } = await call({ ...base, p_locale });
    if (isMissingRpc(error)) {
      ({ error } = await call(base));
    }
    if (error) throw new Error(error.message);
    lastSent = `${token}|${p_locale}`;
  }

  return {
    run,
    register(token: string, locale: Locale, then?: () => Promise<void>): Promise<void> {
      return run(async () => {
        await send(token, locale);
        await then?.();
      });
    },
    /** Resolves true when the server was told, false when there was nothing to send. */
    languageChanged(locale: Locale): Promise<boolean> {
      return run(async () => {
        const token = await deps.storedToken();
        if (!token) return false;
        if (lastSent === `${token}|${toServerLocale(locale)}`) return false;
        await send(token, locale);
        return true;
      });
    },
    /** Signed out: the next account's language is sent even if it's the same. */
    forget(): void {
      lastSent = null;
    },
  };
}
