import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { ErrorBoundaryProps } from "expo-router";

import { tr } from "@/lib/i18n/instance";
import { colors, fonts } from "@/lib/theme";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";

/**
 * Shown when a screen throws while drawing (app/_layout.tsx exports it as
 * expo-router's ErrorBoundary). Without one, a release build just closes.
 * It replaces the whole app, providers included, so it uses none of them:
 * the wording comes from `tr`, not `useT`. The error goes to the device log,
 * never on screen.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error("[app] A screen crashed:", error);
  }, [error]);

  return (
    <View style={styles.screen} accessibilityRole="alert">
      <Text style={styles.title}>{tr("crash.title")}</Text>
      <Text style={styles.body}>{tr("crash.body")}</Text>
      <PrimaryButton label={tr("common.tryAgain")} onPress={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    gap: 16,
    backgroundColor: colors.sand,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    color: colors.pineTeal,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },
});
