import { useState } from "react";
import { StyleSheet } from "react-native";
import { router } from "expo-router";

import { useT } from "@/lib/i18n/locale-context";
import { LOGIN_TIMEOUT_MS, loginFailure } from "@/lib/login-failure";
import { logLogin } from "@/lib/login-log";
import { showNoInternet } from "@/lib/no-internet-popup";
import { RequestTimeoutError, withTimeout } from "@/lib/request-timeout";
import { isEmailFormat } from "@/lib/email-format";
import { colors } from "@/lib/theme";
import { queryClient } from "@/lib/query-client";
import { accountKindKey, saveAccountKind } from "@/hooks/use-account-kind";
import { supabase } from "@/services/supabase";
import { signIn } from "@/services/api/auth";
import { AuthFrame, AuthHeading, SwitchLink } from "@/components/ui/auth-frame";
import { TextField } from "@/components/ui/text-field";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";

/**
 * Sign-in for a helper who has already claimed her account (KNOWN_GAPS.md
 * O3). Without this, losing the session -- reinstall, new phone, sign-out --
 * left only the invite-code screen, whose code is single-use and already
 * spent. Also the entry point for a forgotten password: the reset link opens
 * the web dashboard's /reset-password page, then she comes back here.
 *
 * Everyone signs in here, employer or kasambahay; the account's type decides
 * where it lands (helper tabs, or the dashboard in app/manager.tsx). New
 * people pick which kind they are on create-account.tsx.
 */
export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const t = useT();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password || loading) return;
    // The same check, and the same words, as forgot password: a typo is told
    // at once, not after a round trip (QA 2026-12-02 F-07).
    if (!isEmailFormat(email)) {
      setError(t("forgot.invalidEmail"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { kind, userId } = await withTimeout(async (signal) => {
        const signedInAs = await signIn(email, password, signal);
        const { data } = await supabase.auth.getSession();
        return { kind: signedInAs, userId: data.session?.user.id };
      }, LOGIN_TIMEOUT_MS);
      queryClient.setQueryData(accountKindKey(userId), kind);
      if (userId) void saveAccountKind(userId, kind).catch(() => {});
      router.replace(kind === "manager" ? "/manager" : "/(app)/today");
    } catch (err) {
      const failure = loginFailure(err);
      logLogin(failure.code, failure.detail);
      if (failure.noInternet) showNoInternet(failure.code);
      // No answer within the limit: the phone's own English must not reach her.
      setError(
        err instanceof Error && !(err instanceof RequestTimeoutError)
          ? err.message
          : t(err instanceof RequestTimeoutError ? "serviceError.unreachable" : "signIn.failed"),
      );
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = () =>
    router.push({ pathname: "/(auth)/forgot-password", params: { email: email.trim() } });

  return (
    <AuthFrame legal>
      <AuthHeading
        title={t("signIn.title")}
        accent={t("signIn.titleAccent")}
        testID="signin-heading"
      />

      <TextField
        size="auth"
        label={t("common.email")}
        testID="signin-email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setError(null);
        }}
        placeholder={t("common.emailPlaceholder")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />
      <TextField
        size="auth"
        label={t("common.password")}
        labelAction={{
          label: t("signIn.forgot"),
          onPress: forgotPassword,
          testID: "signin-forgot",
        }}
        testID="signin-password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setError(null);
        }}
        placeholder={t("signIn.passwordPlaceholder")}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert" testID="signin-error">
          {error}
        </Text>
      ) : null}

      <PrimaryButton
        size="auth"
        label={t("signIn.submit")}
        testID="signin-submit"
        loading={loading}
        disabled={!email.trim() || !password}
        onPress={submit}
      />

      <SwitchLink
        question={t("signIn.newHere")}
        action={t("signIn.create")}
        testID="signin-create"
        onPress={() => router.push("/(auth)/create-account")}
      />
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.terracottaInk,
  },
});
