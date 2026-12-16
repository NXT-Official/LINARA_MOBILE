import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { useT } from "@/lib/i18n/locale-context";
import { colors, type } from "@/lib/theme";
import { useSession } from "@/lib/session-context";
import { getMyEmployments } from "@/services/api/employment";
import { getMyTermsOnFile } from "@/services/api/record";
import { PrivacyAccountCard } from "@/components/features/account/privacy-account-card";
import { HeaderFrame } from "@/components/features/shell/header-frame";
import { KeyboardScrollView } from "@/components/ui/keyboard-screen";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

/**
 * Privacy policy and terms (opened from the account sheet): the policy and
 * terms links and, at the bottom, Delete my account with its confirm flow,
 * exactly what the card at the end of My Record held before. Open with or
 * without a household, so she can always leave Linara. Not a tab (hidden in
 * the layout); the back control goes back, or to the tab she can always open
 * when there is nothing behind it.
 */
export default function PrivacyScreen() {
  const t = useT();
  const { session } = useSession();
  const employmentsQuery = useQuery({
    queryKey: ["my-employments", session?.user.id],
    queryFn: getMyEmployments,
    enabled: Boolean(session),
  });
  const current = (employmentsQuery.data ?? []).find((e) => e.status === "ACTIVE") ?? null;
  // The same read as My Record's, from the cache: has she given notice?
  const termsQuery = useQuery({
    queryKey: ["terms-on-file", current?.helperId],
    queryFn: () => getMyTermsOnFile(current?.helperId as string),
    enabled: Boolean(current),
  });

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(current ? "/(app)/today" : "/(app)/record");
  };

  return (
    <View style={styles.screen}>
      <HeaderFrame testID="privacy-header">
        <View style={styles.topRow}>
          <PressFeedback
            testID="privacy-back"
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            hitSlop={4}
            onPress={goBack}
            style={styles.back}
          >
            <Ionicons name="chevron-back" size={22} color={colors.cardCream} />
          </PressFeedback>
          <Text style={[type.screenTitle, styles.title]} accessibilityRole="header">
            {t("shell.privacyRow")}
          </Text>
        </View>
      </HeaderFrame>
      <KeyboardScrollView
        style={styles.body}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <PrivacyAccountCard
          employed={current !== null}
          noticeGiven={Boolean(termsQuery.data?.noticeLastDay)}
        />
      </KeyboardScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  topRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  title: { flex: 1, color: colors.cardCream },
  body: { flex: 1 },
  content: { padding: 16, gap: 12 },
});
