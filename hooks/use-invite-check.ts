import { useEffect, useRef, useState } from "react";
import { Platform, type TextInputProps } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { useT } from "@/lib/i18n/locale-context";
import { inviteFailureKey, isInviteCodeLength } from "@/lib/invite-code";
import { createLatestGuard } from "@/lib/latest-guard";
import { InviteLookupError, verifyInviteCode } from "@/services/api/handshake";

/** What came of asking about a code: carry on with it, or say why not. */
export type InviteCheck =
  | { status: "ok" }
  | { status: "error"; message: string }
  | { status: "busy" }
  /** The answer came after she left the screen or asked again: do nothing with it. */
  | { status: "stale" };

/**
 * The invite code field's keyboard: capitals, no autocorrect, and on Android
 * "visible-password", which turns off suggestions and composing text (a
 * suggestion strip would otherwise re-insert its last word over the code).
 */
export const inviteCodeFieldProps: Pick<
  TextInputProps,
  "autoCapitalize" | "autoCorrect" | "keyboardType"
> = {
  autoCapitalize: "characters",
  autoCorrect: false,
  keyboardType: Platform.OS === "android" ? "visible-password" : undefined,
};

/**
 * Looks a typed invite code up BEFORE the review page opens, so a code that
 * does not resolve keeps her on the code step with the reason under the field
 * (QA 2026-12-02 F-03). The answer is put in the query cache under the key the
 * review page reads, so a found code opens it with no second round trip. A
 * second tap while the first lookup is out is ignored ("busy"). An answer that
 * arrives after she left the screen, or after a newer lookup began, is "stale":
 * it sets no error and the caller must not navigate on it. The request itself
 * has a 15 s limit (services/api/handshake.ts), so the lock is always released.
 */
export function useInviteCheck() {
  const t = useT();
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);
  const lock = useRef(false);
  const guard = useRef(createLatestGuard());
  useEffect(() => {
    const g = guard.current;
    g.revive();
    return () => g.dispose();
  }, []);

  const check = async (code: string, lengthMessage: string): Promise<InviteCheck> => {
    if (lock.current) return { status: "busy" };
    if (!isInviteCodeLength(code)) return { status: "error", message: lengthMessage };
    lock.current = true;
    const ticket = guard.current.begin();
    setChecking(true);
    try {
      await queryClient.fetchQuery({
        queryKey: ["invite-terms", code],
        queryFn: () => verifyInviteCode(code),
        staleTime: 30_000,
        retry: false,
      });
      return guard.current.isCurrent(ticket) ? { status: "ok" } : { status: "stale" };
    } catch (err) {
      if (!guard.current.isCurrent(ticket)) return { status: "stale" };
      const outcome = err instanceof InviteLookupError ? err.outcome : "network";
      return { status: "error", message: t(inviteFailureKey(outcome)) };
    } finally {
      lock.current = false;
      if (guard.current.isCurrent(ticket)) setChecking(false);
    }
  };

  return { checking, check };
}
