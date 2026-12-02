import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useT } from "@/lib/i18n/locale-context";
import {
  ACCOUNT_REQUEST_TIMEOUT_MS,
  RequestTimeoutError,
  withTimeout,
} from "@/lib/request-timeout";
import { isEmailFormat } from "@/lib/email-format";
import { colors, fonts } from "@/lib/theme";
import { textParts } from "@/lib/i18n/translate";
import { requestPasswordReset } from "@/services/api/auth";
import { AuthFrame, AuthHeading, SwitchLink } from "@/components/ui/auth-frame";
import { TextField } from "@/components/ui/text-field";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";

/** Supabase lets one address ask again only after this long. */
const RESEND_AFTER_SECONDS = 60;

/**
 * Forgot password, as its own screen (tester feedback: the old inline note
 * on sign-in was easy to miss). Sends the reset email, then says plainly that
 * it went and what to do next. The link opens the web app's /reset-password,
 * which sends her back here to sign in with the new password.
 */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const t = useT();
  const [email, setEmail] = useState(params.email ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async () => {
    const address = email.trim();
    if (!isEmailFormat(address)) {
      setError(t("forgot.invalidEmail"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await withTimeout(() => requestPasswordReset(address), ACCOUNT_REQUEST_TIMEOUT_MS);
      setSentTo(address);
      setWait(RESEND_AFTER_SECONDS);
    } catch (err) {
      // No answer within the limit: the phone's own English must not reach her.
      setError(
        err instanceof Error && !(err instanceof RequestTimeoutError)
          ? err.message
          : t(err instanceof RequestTimeoutError ? "serviceError.unreachable" : "forgot.failed"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame>
      {sentTo ? (
        <View style={styles.sentCard} accessibilityRole="alert">
          <Ionicons name="mail-open-outline" size={36} color={colors.headerGreen} />
          <Text style={styles.sentTitle}>{t("forgot.sentTitle")}</Text>
          <Text style={styles.sentBody}>
            {textParts(t("forgot.sentBody")).map((part, i) =>
              typeof part === "string" ? (
                part
              ) : (
                <Text key={i} style={styles.strong}>
                  {sentTo}
                </Text>
              ),
            )}
          </Text>
          <Text style={styles.sentHint}>{t("forgot.sentHint")}</Text>
        </View>
      ) : (
        <AuthHeading
          title={t("forgot.title")}
          accent={t("forgot.titleAccent")}
          hint={t("forgot.subtitle")}
          testID="forgot-heading"
        />
      )}

      {sentTo ? null : (
        <TextField
          size="auth"
          label={t("common.email")}
          testID="forgot-email"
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
          returnKeyType="send"
          onSubmitEditing={send}
        />
      )}

      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert" testID="forgot-error">
          {error}
        </Text>
      ) : null}

      {sentTo ? (
        <>
          <PrimaryButton
            size="auth"
            label={t("common.backToSignIn")}
            onPress={() => router.replace("/(auth)/sign-in")}
          />
          <PrimaryButton
            size="auth"
            label={wait > 0 ? t("forgot.resendIn", { seconds: wait }) : t("forgot.resend")}
            variant="secondary"
            loading={loading}
            disabled={wait > 0}
            onPress={send}
          />
          <SwitchLink
            action={t("forgot.otherEmail")}
            onPress={() => {
              setSentTo(null);
              setError(null);
            }}
          />
        </>
      ) : (
        <>
          <PrimaryButton
            size="auth"
            label={t("forgot.send")}
            testID="forgot-send"
            loading={loading}
            disabled={!email.trim()}
            onPress={send}
          />
          <SwitchLink
            question={t("forgot.remember")}
            action={t("signIn.link")}
            testID="forgot-back-link"
            onPress={() => router.back()}
          />
        </>
      )}
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  sentCard: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  sentTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    lineHeight: 26,
    color: colors.ink,
    textAlign: "center",
  },
  sentBody: { fontSize: 13, lineHeight: 20, color: colors.ink, textAlign: "center" },
  sentHint: { fontSize: 12, lineHeight: 18, color: colors.mutedInk, textAlign: "center" },
  strong: { fontWeight: "700" },
  errorText: { fontSize: 13, lineHeight: 19, color: colors.terracottaInk },
});
