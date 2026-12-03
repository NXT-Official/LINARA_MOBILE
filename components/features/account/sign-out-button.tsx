import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useBackToClose } from "@/hooks/use-back-to-close";
import { useT } from "@/lib/i18n/locale-context";
import { colors, type } from "@/lib/theme";
import { signOutHelper } from "@/services/api/auth";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";

/**
 * Two-tap log out. The first tap only asks, so a stray touch can't log her
 * out; signOutHelper refuses while offline actions are still queued and the
 * reason is shown inline. `variant="row"` is the account sheet's "Log out"
 * row (icon and words, no button); the question then opens in its place.
 * `onConfirmShown` lets a scrolling screen bring the buttons into view
 * (QA LM-18).
 */
export function SignOutButton({
  onConfirmShown,
  variant = "button",
}: { onConfirmShown?: () => void; variant?: "button" | "row" } = {}) {
  const [confirming, setConfirming] = useState(false);
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back dismisses the "sure ka ba?" question instead of leaving the tab with it open.
  useBackToClose(confirming, () => setConfirming(false), loading);

  const signOut = async () => {
    setLoading(true);
    setError(null);
    try {
      await signOutHelper();
      router.replace("/(auth)/sign-in");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("signOut.failed"));
      setConfirming(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={variant === "row" ? styles.rowWrap : styles.wrap}>
      {confirming ? (
        <View style={styles.confirmCard} testID="sign-out-confirm">
          <Text style={styles.prompt}>{t("signOut.confirm")}</Text>
          <View style={styles.row} onLayout={onConfirmShown}>
            <PrimaryButton
              label={t("signOut.cancel")}
              variant="quiet"
              style={styles.half}
              onPress={() => setConfirming(false)}
            />
            <PrimaryButton
              label={t("signOut.button")}
              variant="danger"
              testID="sign-out-confirm-button"
              style={styles.half}
              loading={loading}
              onPress={signOut}
            />
          </View>
        </View>
      ) : variant === "row" ? (
        <Pressable
          testID="sign-out-row"
          accessibilityRole="button"
          accessibilityLabel={t("signOut.button")}
          onPress={() => setConfirming(true)}
          style={styles.logOutRow}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.ink} />
          <Text style={styles.logOutText}>{t("signOut.button")}</Text>
        </Pressable>
      ) : (
        <PrimaryButton
          label={t("signOut.button")}
          testID="sign-out-button"
          variant="secondary"
          onPress={() => setConfirming(true)}
        />
      )}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Clear space above the tab bar, so it is not a stray tap away from it.
  wrap: {
    marginTop: 24,
    marginBottom: 24,
    gap: 10,
  },
  rowWrap: { gap: 10 },
  logOutRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  logOutText: { ...type.body, color: colors.ink },
  // The question and its buttons share one container.
  confirmCard: {
    gap: 12,
    padding: 16,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardCream,
  },
  prompt: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  half: {
    flex: 1,
  },
  errorText: {
    fontSize: 13,
    color: colors.terracottaInk,
  },
});
