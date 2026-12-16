import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useT } from "@/lib/i18n/locale-context";
import { colors, type } from "@/lib/theme";
import { LanguageMenu } from "@/components/features/account/language-menu";
import { SignOutButton } from "@/components/features/account/sign-out-button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Text } from "@/components/ui/text";

/**
 * The member's account sheet (reference page 7), opened from the initials in
 * the header: her initials, full name and mobile number (when known), then
 * Language (with the language chip), Privacy policy and terms, and Log out.
 * No plan row: members never pay. Log out keeps its two-step question and the
 * unsynced-work refusal (SignOutButton).
 */
export function AccountSheet({
  visible,
  onClose,
  fullName,
  initials,
  phone,
}: {
  visible: boolean;
  onClose: () => void;
  fullName: string | null;
  initials: string;
  phone: string | null;
}) {
  const t = useT();

  const openPrivacy = () => {
    onClose();
    router.push("/(app)/privacy");
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t("shell.accountTitle")}
      hideTitle
      testID="account-sheet"
    >
      <View style={styles.identity}>
        <View style={styles.circle} accessibilityElementsHidden importantForAccessibility="no">
          <Text style={[type.cardTitle, styles.circleText]}>{initials}</Text>
        </View>
        <View style={styles.idText}>
          {fullName ? (
            <Text style={[type.item, styles.name]} numberOfLines={2}>
              {fullName}
            </Text>
          ) : null}
          {phone ? <Text style={[type.smallest, styles.phone]}>{phone}</Text> : null}
        </View>
      </View>

      <View style={styles.rows}>
        <View style={[styles.row, styles.line]}>
          <Ionicons name="globe-outline" size={20} color={colors.ink} />
          <Text style={[type.body, styles.rowLabel]}>{t("shell.languageRow")}</Text>
          <LanguageMenu variant="chip" tone="onLight" />
        </View>

        <Pressable
          testID="account-privacy"
          accessibilityRole="button"
          accessibilityLabel={t("shell.privacyRow")}
          onPress={openPrivacy}
          style={[styles.row, styles.line]}
        >
          <Ionicons name="document-text-outline" size={20} color={colors.ink} />
          <Text style={[type.body, styles.rowLabel]}>{t("shell.privacyRow")}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedInk} />
        </Pressable>

        <SignOutButton variant="row" />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 4 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.sageTint,
    alignItems: "center",
    justifyContent: "center",
  },
  circleText: { color: colors.headerGreen },
  idText: { flex: 1, gap: 2 },
  name: { color: colors.ink },
  phone: { color: colors.mutedInk },
  rows: { gap: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  rowLabel: { flex: 1, color: colors.ink },
  line: { borderBottomWidth: 1, borderBottomColor: colors.neutralTint },
});
