import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";

import { i18n } from "@/lib/i18n/instance";
import { parseLocale } from "@/lib/i18n/locales";
import { queryClient } from "@/lib/query-client";
import { registerForPush, updatePushLocale } from "@/lib/notifications";
import { useSession } from "@/lib/session-context";
import { useAccountKind } from "@/hooks/use-account-kind";

const ROUTES = ["/today", "/week"] as const;
type PushRoute = (typeof ROUTES)[number];

function openFrom(response: Notifications.NotificationResponse | null) {
  const url = response?.notification.request.content.data?.url;
  if (!ROUTES.includes(url as PushRoute)) return;
  // What the push announced may not be in the cache yet.
  void queryClient.invalidateQueries();
  router.push(url as PushRoute);
  Notifications.clearLastNotificationResponse();
}

/**
 * Registers this phone for pushes once she is signed in, and opens the screen
 * a tapped notification points at -- including the tap that launched the app.
 * Managers aren't registered: every push goes to a helper, and its links open
 * helper tabs. While she is signed in, a language switch is passed on, so her
 * pushes follow it without a reinstall.
 */
export function usePushNotifications() {
  const { session } = useSession();
  const kindQuery = useAccountKind();
  const userId = kindQuery.isLoading || kindQuery.data === "manager" ? undefined : session?.user.id;

  useEffect(() => {
    if (userId) void registerForPush();
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const onLanguage = (lng: string) => void updatePushLocale(parseLocale(lng));
    i18n.on("languageChanged", onLanguage);
    return () => i18n.off("languageChanged", onLanguage);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    openFrom(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(openFrom);
    return () => subscription.remove();
  }, [userId]);
}
