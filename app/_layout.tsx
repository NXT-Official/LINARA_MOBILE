// Hermes has no Intl.PluralRules; i18next needs it for plurals (lib/i18n/instance.ts).
import "intl-pluralrules";
import { useEffect } from "react";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

import { queryClient } from "@/lib/query-client";
import { recordPersister, SAVED_RECORD_MAX_AGE, shouldSaveQuery } from "@/lib/query-persist";
import { LocaleProvider } from "@/lib/i18n/locale-context";
import { SessionProvider } from "@/lib/session-context";
import { useOfflineSync } from "@/hooks/use-offline-sync";
import { usePushNotifications } from "@/hooks/use-push-notifications";

// expo-router looks for this name: what shows when a screen crashes.
export { CrashScreen as ErrorBoundary } from "@/components/ui/crash-screen";

SplashScreen.preventAutoHideAsync();

/** Needs a QueryClientProvider ancestor for useOfflineSync's cache invalidation, so it can't live in RootLayout itself. */
function AppShell() {
  useOfflineSync();
  usePushNotifications();

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="dark" />
    </>
  );
}

/**
 * Root provider shell (roadmap Story 5, step 1). Mounts the persisted
 * Supabase session and the shared TanStack Query cache above every route,
 * then defers to file-based routing for the (auth)/(app) split.
 *
 * Also loads the brand's typography (roadmap Story 11 step 4, matched to
 * the web: Poppins in four weights; family names here must match
 * lib/theme.ts's `fonts` tokens) before
 * revealing the app, so no screen ever flashes the system font first.
 */
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <LocaleProvider>
      <SessionProvider>
        {/* Record ko is kept on the phone for when there's no internet (lib/query-persist.ts). */}
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: recordPersister,
            maxAge: SAVED_RECORD_MAX_AGE,
            dehydrateOptions: { shouldDehydrateQuery: shouldSaveQuery },
          }}
        >
          <AppShell />
        </PersistQueryClientProvider>
      </SessionProvider>
    </LocaleProvider>
  );
}
