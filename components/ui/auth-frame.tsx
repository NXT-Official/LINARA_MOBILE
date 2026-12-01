import { useCallback, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/lib/i18n/locale-context";
import { textParts } from "@/lib/i18n/translate";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { colors, fonts } from "@/lib/theme";
import { LanguageMenu } from "@/components/features/account/language-menu";
import { KEYBOARD_BEHAVIOR } from "@/components/ui/keyboard-screen";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

/** How far the white card rises over the green top. */
const CARD_OVERLAP = 84;
/** Gap between the logo line and the card's top edge. */
const LOGO_TO_CARD = 32;

/**
 * The frame shared by the sign-in screens (drawing: presko-haven-ref page 5):
 * a green top with soft circles, back button and language chip, the logo
 * line, and a white card that overlaps the green and holds the screen's form
 * (the children). `legal` adds the "By continuing, you agree to our Terms and
 * Privacy Policy" line at the bottom. Fluid: no fixed widths, the circles
 * scale with the window, and the whole thing scrolls above the keyboard.
 */
export function AuthFrame({ children, legal }: { children: ReactNode; legal?: boolean }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // The sign-in layout pads every screen below the status bar; the green runs
  // up under it, and the bar's icons turn light for as long as this is shown.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  const canGoBack = router.canGoBack();

  return (
    <View style={[styles.root, { marginTop: -insets.top }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={KEYBOARD_BEHAVIOR}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          overScrollMode="never"
        >
          <View
            style={[
              styles.header,
              { paddingTop: insets.top + 12, paddingBottom: CARD_OVERLAP + LOGO_TO_CARD },
            ]}
          >
            <View style={styles.circles} pointerEvents="none">
              <View
                style={[
                  styles.circleDeep,
                  {
                    width: width * 0.95,
                    height: width * 0.95,
                    borderRadius: width,
                    left: -width * 0.5,
                    top: -width * 0.58,
                  },
                ]}
              />
              <View
                style={[
                  styles.circleLight,
                  {
                    width: width * 1.1,
                    height: width * 1.1,
                    borderRadius: width,
                    left: width * 0.43,
                    top: -width * 0.4,
                  },
                ]}
              />
            </View>

            <View style={styles.topRow}>
              {canGoBack ? (
                <PressFeedback
                  onPress={() => router.back()}
                  accessibilityRole="button"
                  accessibilityLabel={t("common.back")}
                  style={styles.back}
                >
                  <Ionicons name="chevron-back" size={22} color={colors.cardCream} />
                </PressFeedback>
              ) : (
                <View />
              )}
              <LanguageMenu variant="chip" />
            </View>

            <View style={styles.logoRow}>
              <LogoMark />
              <View style={styles.logoText}>
                {/* The name, the same in every language. */}
                {/* eslint-disable-next-line i18next/no-literal-string */}
                <Text style={styles.brand}>Linara</Text>
                <Text style={styles.tagline}>{t("frame.tagline")}</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>{children}</View>

          <View style={styles.spacer} />
          {legal ? (
            <LegalLine bottomInset={insets.bottom} />
          ) : (
            <View style={{ height: insets.bottom + 16 }} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** The logo tile: apricot hinge over a cream stem, on the deep green. */
function LogoMark() {
  return (
    <View style={styles.logoTile} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.logoHinge}>
        <View style={[styles.logoHingeArm, styles.logoHingeLeft]} />
        <View style={[styles.logoHingeArm, styles.logoHingeRight]} />
      </View>
      <View style={styles.logoStem} />
    </View>
  );
}

function LegalLine({ bottomInset }: { bottomInset: number }) {
  const t = useT();
  return (
    <Text style={[styles.legal, { paddingBottom: bottomInset + 16 }]}>
      {textParts(t("frame.legal")).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <Text
            key={i}
            accessibilityRole="link"
            style={styles.legalLink}
            onPress={() => void Linking.openURL(part.name === "terms" ? TERMS_URL : PRIVACY_URL)}
          >
            {part.name === "terms" ? t("frame.legalTerms") : t("frame.legalPrivacy")}
          </Text>
        ),
      )}
    </Text>
  );
}

/**
 * A heading with one accent word. `title` holds an `{accent}` placeholder
 * (its place differs between languages), `accent` is the word itself.
 */
export function AuthHeading({
  title,
  accent,
  hint,
}: {
  title: string;
  accent: string;
  hint?: string;
}) {
  return (
    <View style={styles.headingWrap}>
      <Text style={styles.heading} accessibilityRole="header">
        {textParts(title).map((part, i) =>
          typeof part === "string" ? (
            part
          ) : (
            <Text key={i} style={styles.headingAccent}>
              {accent}
            </Text>
          ),
        )}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/** Centred under the button: a grey question and a bold green link ("Create an account"). */
export function SwitchLink({
  question,
  action,
  onPress,
}: {
  question?: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <PressFeedback
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={question ? `${question} ${action}` : action}
      style={styles.switchLink}
    >
      <Text style={styles.switchText}>
        {question ? `${question} ` : ""}
        <Text style={styles.switchAction}>{action}</Text>
      </Text>
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.sand },
  scroll: { flexGrow: 1 },
  header: {
    backgroundColor: colors.headerGreen,
    paddingHorizontal: 20,
    // Above the card so the language list can drop over it.
    zIndex: 2,
  },
  circles: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" },
  circleDeep: { position: "absolute", backgroundColor: colors.headerGreenDeep, opacity: 0.35 },
  circleLight: {
    position: "absolute",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.3)",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    minHeight: 44,
    zIndex: 3,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 20 },
  logoText: { flex: 1, gap: 2 },
  brand: { fontFamily: fonts.wordmark, fontSize: 18, color: colors.cardCream },
  tagline: { fontSize: 12, lineHeight: 18, color: colors.sageTint },
  logoTile: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.headerGreenDeep,
  },
  logoHinge: { width: 16, height: 8, flexDirection: "row", justifyContent: "center" },
  logoHingeArm: {
    width: 9,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: colors.apricot,
    marginTop: 2,
  },
  logoHingeLeft: { transform: [{ rotate: "32deg" }], marginRight: -2 },
  logoHingeRight: { transform: [{ rotate: "-32deg" }], marginLeft: -2 },
  logoStem: { width: 5, height: 14, borderRadius: 3, marginTop: 4, backgroundColor: colors.cream },
  card: {
    marginHorizontal: 18,
    marginTop: -CARD_OVERLAP,
    padding: 24,
    gap: 16,
    borderRadius: 24,
    backgroundColor: colors.cardCream,
    // Android draws elevation over the language list, so the card is lifted by
    // iOS shadow only and a hairline border on both.
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  spacer: { flex: 1, minHeight: 24 },
  legal: {
    paddingHorizontal: 20,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
    color: colors.mutedInk,
  },
  legalLink: { fontWeight: "700", color: colors.ink },
  headingWrap: { gap: 2 },
  heading: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  headingAccent: { fontFamily: fonts.displayBold, color: colors.accentWord },
  hint: { fontSize: 13, lineHeight: 20, color: colors.mutedInk },
  switchLink: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  switchText: { fontSize: 13, lineHeight: 20, textAlign: "center", color: colors.mutedInk },
  switchAction: { fontWeight: "700", color: colors.headerGreen },
});
