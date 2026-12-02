import { useState } from "react";
import { StyleSheet } from "react-native";
import { router } from "expo-router";

import { useT } from "@/lib/i18n/locale-context";
import { AuthFrame, AuthHeading, SwitchLink } from "@/components/ui/auth-frame";
import { TextField } from "@/components/ui/text-field";
import { PrimaryButton } from "@/components/ui/primary-button";

const INVITE_CODE_LENGTH = 6;

/**
 * Onboarding entry point (roadmap Story 6, step 1). Collects the
 * 6-character invite code a manager generated on the web dashboard's
 * people.tsx and hands off to review-terms.tsx, which does the actual
 * `verifyInviteCode` lookup -- this screen only checks the code shape so a
 * mistyped code fails fast before a network round-trip.
 */
export default function WelcomeScreen() {
  const [code, setCode] = useState("");
  const t = useT();
  const [error, setError] = useState<string | null>(null);

  const submitCode = () => {
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length !== INVITE_CODE_LENGTH) {
      setError(t("welcome.codeLength", { count: INVITE_CODE_LENGTH }));
      return;
    }
    setError(null);
    router.push({ pathname: "/(auth)/review-terms", params: { code: trimmed } });
  };

  return (
    <AuthFrame legal>
      <AuthHeading
        title={t("welcome.title")}
        accent={t("welcome.titleAccent")}
        hint={t("welcome.subtitle")}
      />

      <TextField
        size="auth"
        label={t("welcome.codeLabel")}
        value={code}
        onChangeText={(text) => {
          setCode(text.toUpperCase());
          setError(null);
        }}
        error={error}
        hint={t("welcome.codeHint")}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={INVITE_CODE_LENGTH}
        style={styles.codeInput}
        returnKeyType="go"
        onSubmitEditing={submitCode}
      />

      <PrimaryButton
        size="auth"
        label={t("welcome.continue")}
        onPress={submitCode}
        disabled={!code.trim()}
      />

      <SwitchLink
        question={t("create.haveAccount")}
        action={t("signIn.link")}
        onPress={() => router.replace("/(auth)/sign-in")}
      />
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  codeInput: {
    textAlign: "center",
    fontSize: 20,
    letterSpacing: 6,
    fontWeight: "700",
  },
});
