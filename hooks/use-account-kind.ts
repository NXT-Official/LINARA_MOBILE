import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery } from "@tanstack/react-query";

import { kindWithFallback } from "@/lib/login-failure";
import { useSession } from "@/lib/session-context";
import { getAccountKind, type AccountKind } from "@/services/api/auth";

export const accountKindKey = (userId: string | undefined) => ["account-kind", userId] as const;

const savedKindKey = (userId: string) => `linara.account-kind.${userId}`;

/** Kept on the phone, so the app still opens on the right side with no internet. */
export const saveAccountKind = (userId: string, kind: AccountKind) =>
  AsyncStorage.setItem(savedKindKey(userId), kind);

async function readSavedKind(userId: string): Promise<AccountKind | null> {
  const saved = await AsyncStorage.getItem(savedKindKey(userId));
  return saved === "helper" || saved === "manager" ? saved : null;
}

/**
 * Whether the signed-in account is a helper or a manager, for routing between
 * the helper tabs and the manager dashboard. An account's kind doesn't change,
 * so it's fetched once per sign-in; sign-in.tsx seeds it to skip even that.
 */
export function useAccountKind() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: accountKindKey(userId),
    queryFn: () =>
      kindWithFallback({
        fetchKind: getAccountKind,
        readSaved: () => readSavedKind(userId as string),
        save: (kind) => saveAccountKind(userId as string, kind),
      }),
    enabled: Boolean(userId),
    staleTime: Infinity,
  });
}
