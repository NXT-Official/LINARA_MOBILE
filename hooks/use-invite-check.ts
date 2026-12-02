import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useT } from "@/lib/i18n/locale-context";
import { inviteFailureKey, isInviteCodeLength } from "@/lib/invite-code";
import { InviteLookupError, verifyInviteCode } from "@/services/api/handshake";

/** What came of asking about a code: carry on with it, or say why not. */
export type InviteCheck =
  { status: "ok" } | { status: "error"; message: string } | { status: "busy" };

/**
 * Looks a typed invite code up BEFORE the review page opens, so a code that
 * does not resolve keeps her on the code step with the reason under the field
 * (QA 2026-12-02 F-03). The answer is put in the query cache under the key the
 * review page reads, so a found code opens it with no second round trip. A
 * second tap while the first lookup is out is ignored ("busy").
 */
export function useInviteCheck() {
  const t = useT();
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);
  const lock = useRef(false);

  const check = async (code: string, lengthMessage: string): Promise<InviteCheck> => {
    if (lock.current) return { status: "busy" };
    if (!isInviteCodeLength(code)) return { status: "error", message: lengthMessage };
    lock.current = true;
    setChecking(true);
    try {
      await queryClient.fetchQuery({
        queryKey: ["invite-terms", code],
        queryFn: () => verifyInviteCode(code),
        staleTime: 30_000,
        retry: false,
      });
      return { status: "ok" };
    } catch (err) {
      const outcome = err instanceof InviteLookupError ? err.outcome : "network";
      return { status: "error", message: t(inviteFailureKey(outcome)) };
    } finally {
      lock.current = false;
      setChecking(false);
    }
  };

  return { checking, check };
}
