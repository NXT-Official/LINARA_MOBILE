import { useState } from "react";
import { StyleSheet } from "react-native";
import { router } from "expo-router";

import { useT } from "@/lib/i18n/locale-context";
import { colors } from "@/lib/theme";
import { queryClient } from "@/lib/query-client";
import { accountKindKey } from "@/hooks/use-account-kind";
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
    if (!email.trim() || !password) return;
    setLoading(true);
    setError(null);
    try {
      const kind = await signIn(email, password);
      const { data } = await supabase.auth.getSession();
      queryClient.setQueryData(accountKindKey(data.session?.user.id), kind);
      router.replace(kind === "manager" ? "/manager" : "/(app)/today");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("signIn.failed"));
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = () =>
    router.push({ pathname: "/(auth)/forgot-password", params: { email: email.trim() } });

  return (
    <AuthFrame legal>
      <AuthHeading title={t("signIn.title")} accent={t("signIn.titleAccent")} />

      <TextField
        size="auth"
        label={t("common.email")}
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
        labelAction={{ label: t("signIn.forgot"), onPress: forgotPassword }}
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
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <PrimaryButton
        size="auth"
        label={t("signIn.submit")}
        loading={loading}
        disabled={!email.trim() || !password}
        onPress={submit}
      />

      <SwitchLink
        question={t("signIn.newHere")}
        action={t("signIn.create")}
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
