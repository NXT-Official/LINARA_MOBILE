import { describe, expect, it } from "vitest";

import { createPushRegistrar, isMissingRpc, toServerLocale, type Rpc } from "./push-locale";

/**
 * Pushes in her app language (../LINARA/supabase/add-push-locale.sql). The
 * Supabase rpc is the only fake: it records what the server would receive.
 */

type Call = { fn: string; args: Record<string, string> };
type Reply = { error: { code?: string; message: string } | null };

function fakeRpc(replies: (call: Call) => Reply | Promise<Reply> = () => ({ error: null })) {
  const calls: Call[] = [];
  const rpc: Rpc = async (fn, args) => {
    const call = { fn, args: { ...args } };
    calls.push(call);
    return replies(call);
  };
  return { rpc, calls };
}

const OLD_SERVER: Reply = {
  error: {
    code: "PGRST202",
    message:
      "Could not find the function public.register_push_token(p_locale, p_platform, p_token) in the schema cache",
  },
};
const TOKEN = "ExponentPushToken[abc]";

describe("toServerLocale", () => {
  it("sends the server's codes: the app's tl is Filipino (fil)", () => {
    expect(toServerLocale("tl")).toBe("fil");
    expect(toServerLocale("en")).toBe("en");
    expect(toServerLocale("es")).toBe("es");
    expect(toServerLocale("zh-CN")).toBe("zh-CN");
    expect(toServerLocale("ja")).toBe("ja");
  });
});

describe("isMissingRpc", () => {
  it("spots a server without the 3-argument function", () => {
    expect(isMissingRpc(OLD_SERVER.error)).toBe(true);
    expect(
      isMissingRpc({ code: "42883", message: "function x(text, text, text) does not exist" }),
    ).toBe(true);
    expect(
      isMissingRpc({
        message: "function public.register_push_token(text, text, text) does not exist",
      }),
    ).toBe(true);
  });

  it("anything else is a real failure, not a reason to retry", () => {
    expect(isMissingRpc(null)).toBe(false);
    expect(isMissingRpc({ message: "Not authenticated" })).toBe(false);
    expect(isMissingRpc({ code: "P0001", message: "Not an Expo push token" })).toBe(false);
    expect(isMissingRpc({ message: "TypeError: Network request failed" })).toBe(false);
    expect(
      isMissingRpc({ code: "PGRST203", message: "Could not choose the best candidate function" }),
    ).toBe(false);
    expect(isMissingRpc({ code: "42501", message: "permission denied for function" })).toBe(false);
  });
});

describe("register", () => {
  it("sends the token, platform and her language", async () => {
    for (const [app, server] of [
      ["tl", "fil"],
      ["en", "en"],
      ["es", "es"],
      ["zh-CN", "zh-CN"],
      ["ja", "ja"],
    ] as const) {
      const { rpc, calls } = fakeRpc();
      await createPushRegistrar({
        rpc,
        platform: "android",
        storedToken: async () => null,
      }).register(TOKEN, app);
      expect(calls).toEqual([
        {
          fn: "register_push_token",
          args: { p_token: TOKEN, p_platform: "android", p_locale: server },
        },
      ]);
    }
  });

  it("server without add-push-locale.sql: retries once without p_locale, and succeeds", async () => {
    const { rpc, calls } = fakeRpc((c) => ("p_locale" in c.args ? OLD_SERVER : { error: null }));
    const after: string[] = [];
    await createPushRegistrar({ rpc, platform: "ios", storedToken: async () => null }).register(
      TOKEN,
      "ja",
      async () => {
        after.push("stored");
      },
    );
    expect(calls.map((c) => c.args)).toEqual([
      { p_token: TOKEN, p_platform: "ios", p_locale: "ja" },
      { p_token: TOKEN, p_platform: "ios" },
    ]);
    expect(after).toEqual(["stored"]);
  });

  it("the retry failing too is reported, and only one retry is made", async () => {
    const { rpc, calls } = fakeRpc(() => OLD_SERVER);
    await expect(
      createPushRegistrar({ rpc, platform: "android", storedToken: async () => null }).register(
        TOKEN,
        "en",
      ),
    ).rejects.toThrow(/Could not find the function/);
    expect(calls).toHaveLength(2);
  });

  it("a real error (not signed in, bad token, offline) is not retried and stops what comes after", async () => {
    for (const message of [
      "Not authenticated",
      "Not an Expo push token",
      "Network request failed",
    ]) {
      const { rpc, calls } = fakeRpc(() => ({ error: { message } }));
      let after = false;
      await expect(
        createPushRegistrar({ rpc, platform: "android", storedToken: async () => null }).register(
          TOKEN,
          "en",
          async () => {
            after = true;
          },
        ),
      ).rejects.toThrow(message);
      expect(calls).toHaveLength(1);
      expect(after).toBe(false);
    }
  });

  it("the rpc itself throwing (no network) rejects instead of hanging the queue", async () => {
    let first = true;
    const { rpc, calls } = fakeRpc(() => {
      if (first) {
        first = false;
        throw new TypeError("Network request failed");
      }
      return { error: null };
    });
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    await expect(r.register(TOKEN, "en")).rejects.toThrow("Network request failed");
    await expect(r.languageChanged("ja")).resolves.toBe(true);
    expect(calls.at(-1)?.args.p_locale).toBe("ja");
  });
});

describe("languageChanged", () => {
  it("no token stored on this phone: nothing is sent", async () => {
    const { rpc, calls } = fakeRpc();
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => null });
    expect(await r.languageChanged("ja")).toBe(false);
    expect(await r.languageChanged("es")).toBe(false);
    expect(calls).toEqual([]);
  });

  it("a stored but empty token counts as none", async () => {
    const { rpc, calls } = fakeRpc();
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => "" });
    expect(await r.languageChanged("ja")).toBe(false);
    expect(calls).toEqual([]);
  });

  it("a token stored: re-sends it with the new language", async () => {
    const { rpc, calls } = fakeRpc();
    const r = createPushRegistrar({ rpc, platform: "ios", storedToken: async () => TOKEN });
    expect(await r.languageChanged("zh-CN")).toBe(true);
    expect(calls).toEqual([
      { fn: "register_push_token", args: { p_token: TOKEN, p_platform: "ios", p_locale: "zh-CN" } },
    ]);
  });

  it("the same language again (the app re-reading her choice on start): not sent twice", async () => {
    const { rpc, calls } = fakeRpc();
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    await r.register(TOKEN, "es");
    expect(await r.languageChanged("es")).toBe(false);
    expect(await r.languageChanged("ja")).toBe(true);
    expect(await r.languageChanged("ja")).toBe(false);
    expect(await r.languageChanged("tl")).toBe(true);
    expect(calls.map((c) => c.args.p_locale)).toEqual(["es", "ja", "fil"]);
  });

  it("a failed send is tried again on the next change to the same language", async () => {
    let fail = true;
    const { rpc, calls } = fakeRpc(() =>
      fail ? { error: { message: "offline" } } : { error: null },
    );
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    await expect(r.languageChanged("ja")).rejects.toThrow("offline");
    fail = false;
    expect(await r.languageChanged("ja")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("a rotated token is re-sent even in the same language", async () => {
    let stored = TOKEN;
    const { rpc, calls } = fakeRpc();
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => stored });
    await r.register(TOKEN, "en");
    stored = "ExponentPushToken[new]";
    expect(await r.languageChanged("en")).toBe(true);
    expect(calls.at(-1)?.args.p_token).toBe("ExponentPushToken[new]");
  });

  it("old server: still re-registers (2-argument fallback) without throwing", async () => {
    const { rpc, calls } = fakeRpc((c) => ("p_locale" in c.args ? OLD_SERVER : { error: null }));
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    expect(await r.languageChanged("ja")).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it("quick switches whose answers come back out of order: the server ends on the last one", async () => {
    // The first call is the slowest; without ordering, "en" would land last.
    const delays: Record<string, number> = { en: 30, ja: 10, es: 0 };
    const landed: string[] = [];
    const { rpc } = fakeRpc(async (c) => {
      await new Promise((resolve) => setTimeout(resolve, delays[c.args.p_locale] ?? 0));
      landed.push(c.args.p_locale);
      return { error: null };
    });
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    await Promise.all([r.languageChanged("en"), r.languageChanged("ja"), r.languageChanged("es")]);
    expect(landed).toEqual(["en", "ja", "es"]);
  });

  it("sign-out queued after a change runs after it, so the token isn't put back", async () => {
    const order: string[] = [];
    const { rpc } = fakeRpc(async (c) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      order.push(`register:${c.args.p_locale}`);
      return { error: null };
    });
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    const change = r.languageChanged("ja");
    const signOut = r.run(async () => {
      order.push("unregister");
    });
    await Promise.all([change, signOut]);
    expect(order).toEqual(["register:ja", "unregister"]);
  });

  it("a request that never answers times out, and the queue (and sign-out) moves on", async () => {
    let aborted = false;
    const calls: string[] = [];
    const rpc: Rpc = (_fn, args, signal) => {
      calls.push(args.p_locale);
      // Only the first request hangs.
      if (calls.length > 1) return Promise.resolve({ error: null });
      signal.addEventListener("abort", () => {
        aborted = true;
      });
      return new Promise(() => {});
    };
    const r = createPushRegistrar({
      rpc,
      platform: "android",
      storedToken: async () => TOKEN,
      timeoutMs: 20,
    });
    const stuck = r.languageChanged("ja");
    let signedOut = false;
    const signOut = r.run(async () => {
      signedOut = true;
    });
    await expect(stuck).rejects.toThrow("Request timed out");
    await signOut;
    expect(signedOut).toBe(true);
    expect(aborted).toBe(true);
    expect(await r.languageChanged("ja")).toBe(true);
    expect(calls).toEqual(["ja", "ja"]);
  });

  it("after sign-out (forget), the same language is sent again for the next account", async () => {
    const { rpc, calls } = fakeRpc();
    const r = createPushRegistrar({ rpc, platform: "android", storedToken: async () => TOKEN });
    await r.register(TOKEN, "ja");
    r.forget();
    expect(await r.languageChanged("ja")).toBe(true);
    expect(calls).toHaveLength(2);
  });
});
