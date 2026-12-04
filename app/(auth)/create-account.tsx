import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useT } from "@/lib/i18n/locale-context";
import { colors, fonts } from "@/lib/theme";
import { AuthFrame, AuthHeading, SwitchLink } from "@/components/ui/auth-frame";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

type IconName = ComponentProps<typeof Ionicons>["name"];

/**
 * "Create an account": the one place a new person says which kind they are,
 * like an employer / job-seeker switch in a job app. Sign-in itself is shared
 * (sign-in.tsx): the account's type decides where it lands.
 */
export default function CreateAccountScreen() {
  const t = useT();
  return (
    <AuthFrame legal>
      <AuthHeading
        title={t("create.title")}
        accent={t("create.titleAccent")}
        hint={t("create.subtitle")}
        testID="create-heading"
      />

      <Choice
        icon="home-outline"
        tone="sage"
        testID="create-choice-manager"
        title={t("create.employerTitle")}
        body={t("create.employerBody")}
        onPress={() => router.push({ pathname: "/manager", params: { signup: "1" } })}
      />
      <Choice
        icon="person-outline"
        tone="apricot"
        testID="create-choice-member"
        title={t("create.helperTitle")}
        body={t("create.helperBody")}
        onPress={() => router.push("/(auth)/welcome")}
      />

      <SwitchLink
        question={t("create.haveAccount")}
        action={t("signIn.link")}
        testID="create-signin-link"
        onPress={() => router.replace("/(auth)/sign-in")}
      />
    </AuthFrame>
  );
}

function Choice({
  icon,
  tone,
  title,
  body,
  onPress,
  testID,
}: {
  testID: string;
  icon: IconName;
  tone: "sage" | "apricot";
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <PressFeedback
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      style={styles.choice}
    >
      <View
        style={[styles.choiceIcon, tone === "sage" ? styles.iconSage : styles.iconApricot]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        <Ionicons
          name={icon}
          size={22}
          color={tone === "sage" ? colors.headerGreen : colors.apricotDeep}
        />
      </View>
      <View style={styles.choiceText}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceBody}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.mutedInk} />
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 76,
    padding: 14,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.cardCream,
  },
  choiceIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSage: { backgroundColor: colors.sageTint },
  iconApricot: { backgroundColor: colors.apricotTint },
  choiceText: { flex: 1, gap: 2 },
  choiceTitle: { fontFamily: fonts.displayBold, fontSize: 14, lineHeight: 20, color: colors.ink },
  choiceBody: { fontSize: 12, lineHeight: 18, color: colors.mutedInk },
});
