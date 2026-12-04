import { useRef, useState } from "react";
import { StyleSheet, type TextInput as NativeTextInput } from "react-native";
import { router } from "expo-router";

import { inviteCodeFieldProps, useInviteCheck } from "@/hooks/use-invite-check";
import { useT } from "@/lib/i18n/locale-context";
import { INVITE_CODE_LENGTH, inviteCodeFromInput } from "@/lib/invite-code";
import { AuthFrame, AuthHeading, SwitchLink } from "@/components/ui/auth-frame";
import { TextField } from "@/components/ui/text-field";
import { PrimaryButton } from "@/components/ui/primary-button";

/**
 * Onboarding entry point (roadmap Story 6, step 1). Collects the
 * 6-character invite code a manager generated on the web dashboard's
 * people.tsx. The code is looked up HERE (`useInviteCheck`), and only a code
 * that resolved moves on to review-terms.tsx: an unknown, claimed or expired
 * code keeps her on this step with the reason under the field and the cursor
 * back in it, instead of opening a "check the terms" page with nothing to
 * check (QA 2026-12-02 F-03).
 */
export default function WelcomeScreen() {
  const [code, setCode] = useState("");
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<NativeTextInput>(null);
  const { checking, check } = useInviteCheck();

  const submitCode = async () => {
    const result = await check(code, t("welcome.codeLength", { count: INVITE_CODE_LENGTH }));
    // Busy: a lookup is already out. Stale: she left, or asked again, while it ran.
    if (result.status === "busy" || result.status === "stale") return;
    if (result.status === "error") {
      setError(result.message);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    router.push({ pathname: "/(auth)/review-terms", params: { code } });
  };

  return (
    <AuthFrame legal>
      <AuthHeading
        title={t("welcome.title")}
        accent={t("welcome.titleAccent")}
        hint={t("welcome.subtitle")}
        testID="welcome-heading"
      />

      <TextField
        size="auth"
        label={t("welcome.codeLabel")}
        value={code}
        inputRef={inputRef}
        testID="invite-code-input"
        onChangeText={(text) => {
          // Not `maxLength`: that cuts a pasted "ab c 12" at 6 typed characters, spaces
          // included. A paste like "Code: K7P2QX" gives the code, not "CODEK7".
          setCode(inviteCodeFromInput(text));
          setError(null);
        }}
        error={error}
        hint={t("welcome.codeHint")}
        {...inviteCodeFieldProps}
        // Not editable while the lookup is out, so its answer is always about the code on screen.
        editable={!checking}
        style={styles.codeInput}
        returnKeyType="go"
        onSubmitEditing={() => void submitCode()}
      />

      <PrimaryButton
        size="auth"
        label={t("welcome.continue")}
        testID="invite-code-submit"
        onPress={() => void submitCode()}
        loading={checking}
        disabled={!code}
      />

      <SwitchLink
        question={t("create.haveAccount")}
        action={t("signIn.link")}
        testID="welcome-signin-link"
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
