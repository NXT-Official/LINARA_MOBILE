import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "@/services/supabase";
import { i18n, tr } from "./i18n/instance";
import { parseLocale, type Locale } from "./i18n/locales";
import { createPushRegistrar } from "./push-locale";
import { withTimeout } from "./request-timeout";

/**
 * Push notifications (../LINARA/KNOWN_GAPS.md O7). The web app decides when to
 * send (../LINARA/src/features/notifications/push.ts): a manager's explicit
 * override or emergency, and an appointment move while she is on shift.
 * Nothing here pings her on its own.
 *
 * Registration is best-effort: no permission, Expo Go on Android (no remote
 * push there since SDK 53), or no network all leave the app working exactly
 * as before -- she sees everything the next time she opens it.
 */

/** Must match `channelId` in the web sender. */
export const ALERTS_CHANNEL = "alerts";

const TOKEN_KEY = "linara.pushToken";

/**
 * Sends her app language with the token, so pushes come in that language
 * (../LINARA/supabase/add-push-locale.sql; lib/push-locale.ts). One queue for
 * every register/unregister call, so they land in the order made.
 */
const registrar = createPushRegistrar({
  rpc: (fn, args, signal) => supabase.rpc(fn, args).abortSignal(signal),
  platform: Platform.OS === "ios" ? "ios" : "android",
  storedToken: () => AsyncStorage.getItem(TOKEN_KEY),
});

/** The language the app is showing now. */
const appLocale = (): Locale => parseLocale(i18n.language);

// Shown while the app is open too: an emergency shouldn't wait for her to
// notice the screen changed.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Asks once for permission, gets this phone's Expo push token and records it
 * against her account, with the app's language. Safe to call on every app
 * open: the server upserts.
 */
export async function registerForPush(): Promise<void> {
  try {
    if (Platform.OS === "android") {
      // Android 13+ needs a channel before it will show the permission prompt.
      await Notifications.setNotificationChannelAsync(ALERTS_CHANNEL, {
        name: tr("notifications.channel"),
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== "granted") return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

    await registrar.register(token, appLocale(), async () => {
      // Expo can hand this phone a new token (e.g. after its push credentials
      // rotate); the old one would otherwise sit on her account unused.
      const previous = await AsyncStorage.getItem(TOKEN_KEY);
      if (previous && previous !== token) {
        await withTimeout((signal) =>
          supabase.rpc("unregister_push_token", { p_token: previous }).abortSignal(signal),
        );
      }
      await AsyncStorage.setItem(TOKEN_KEY, token);
    });
  } catch (err) {
    console.warn("[push] Not registered for notifications:", err);
  }
}

/**
 * She switched language (or the app finished reading her saved choice):
 * tells the server, so the next push is in it. Only when this phone already
 * registered a token: never asks for permission or fetches a token.
 */
export async function updatePushLocale(locale: Locale): Promise<void> {
  try {
    await registrar.languageChanged(locale);
  } catch (err) {
    console.warn("[push] Language not updated for notifications:", err);
  }
}

/**
 * Drops this phone's token from her account before signing out, so whoever
 * signs in next on a shared phone doesn't get her notifications.
 */
export async function unregisterForPush(): Promise<void> {
  try {
    await registrar.run(async () => {
      registrar.forget();
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) return;
      await withTimeout((signal) =>
        supabase.rpc("unregister_push_token", { p_token: token }).abortSignal(signal),
      );
      await AsyncStorage.removeItem(TOKEN_KEY);
    });
  } catch (err) {
    console.warn("[push] Token not removed:", err);
  }
}
