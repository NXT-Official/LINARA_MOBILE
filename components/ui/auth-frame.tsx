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
import { authMetrics as m, authScale, colors, fonts } from "@/lib/theme";
import { noBreak } from "@/lib/typography";
import { LOGO_TILE_RADIUS, LOGO_VIEWBOX, logoBar, logoSegments } from "@/lib/logo-mark";
import { LanguageMenu } from "@/components/features/account/language-menu";
import { KEYBOARD_BEHAVIOR } from "@/components/ui/keyboard-screen";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

/**
 * Every size here is the drawing's (375 pt wide, lib/theme `authMetrics`) times
 * `authScale(window width)`, so the screen keeps the drawing's proportions on
 * a wider phone. Vertical positions are measured from the bottom of the status
 * bar (`insets.top`), as the drawing's are.
 */
function useScale(): number {
  return authScale(useWindowDimensions().width);
}

/**
 * The frame shared by the sign-in screens (drawing: household-manager hm-02):
 * a green top with soft circles, back button and language chip, the logo
 * line, and a white card that overlaps the green and holds the screen's form
 * (the children). Stacking is by sibling order alone, which both platforms
 * honour: the green is first, the card after it (negative top margin, so it is
 * drawn over the green), and the language list lives in its own Modal. `legal` adds the "By continuing, you agree to our Terms and
 * Privacy Policy" line at the bottom. Fluid: no fixed widths, the circles
 * scale with the window, and the whole thing scrolls above the keyboard.
 */
export function AuthFrame({ children, legal }: { children: ReactNode; legal?: boolean }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const k = useScale();
  const brandStyle = [styles.brand, { fontSize: m.brandFont * k, lineHeight: m.brandLine * k }];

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
              {
                paddingTop: insets.top + m.headerPadTop * k,
                paddingBottom: (m.headerOverlap + m.logoToCard) * k,
                paddingHorizontal: m.headerPadX * k,
                borderBottomLeftRadius: m.headerRadius * k,
                borderBottomRightRadius: m.headerRadius * k,
              },
            ]}
          >
            <View
              style={[
                styles.circles,
                {
                  borderBottomLeftRadius: m.headerRadius * k,
                  borderBottomRightRadius: m.headerRadius * k,
                },
              ]}
              pointerEvents="none"
            >
              <View
                style={[
                  styles.circleLight,
                  {
                    width: width * 0.72,
                    height: width * 0.72,
                    borderRadius: width,
                    left: width * 0.51,
                    top: -width * 0.175,
                  },
                ]}
              />
              <View
                style={[
                  styles.circleSmall,
                  {
                    width: width * 0.52,
                    height: width * 0.52,
                    borderRadius: width,
                    left: -width * 0.16,
                    bottom: -width * 0.226,
                  },
                ]}
              />
            </View>

            <View style={[styles.topRow, { minHeight: m.backSize * k }]}>
              {canGoBack ? (
                <PressFeedback
                  testID="auth-back"
                  onPress={() => router.back()}
                  accessibilityRole="button"
                  accessibilityLabel={t("common.back")}
                  style={[
                    styles.back,
                    {
                      width: m.backSize * k,
                      height: m.backSize * k,
                      borderRadius: m.backRadius * k,
                    },
                  ]}
                  hitSlop={4}
                >
                  <Ionicons
                    name="chevron-back"
                    size={Math.round(22 * k)}
                    color={colors.cardCream}
                  />
                </PressFeedback>
              ) : (
                <View />
              )}
              <LanguageMenu variant="chip" />
            </View>

            <View style={[styles.logoRow, { marginTop: m.backToLogo * k, gap: m.logoGap * k }]}>
              <LogoMark size={m.logoSize * k} />
              <View style={styles.logoText}>
                {/* The name, the same in every language. */}
                {/* eslint-disable-next-line i18next/no-literal-string */}
                <Text style={brandStyle}>Linara</Text>
                <Text
                  style={[
                    styles.tagline,
                    { fontSize: m.taglineFont * k, lineHeight: m.taglineLine * k },
                  ]}
                >
                  {t("frame.tagline")}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.card,
              {
                marginHorizontal: m.cardMargin * k,
                marginTop: -m.headerOverlap * k,
                paddingTop: m.cardPadTop * k,
                paddingHorizontal: m.cardPadX * k,
                paddingBottom: m.cardPadBottom * k,
                borderRadius: m.cardRadius * k,
                gap: m.cardGap * k,
              },
            ]}
          >
            {children}
          </View>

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

/**
 * The Linara mark: apricot roof zigzag over a cream bar on the deep green tile
 * with a thin light outline. Geometry is the web SVG's (lib/logo-mark.ts), drawn
 * with rounded, rotated views because the app has no SVG library. `tile`
 * overrides the tile colour (the member header draws it on a deeper green).
 */
export function LogoMark({ size, tile }: { size: number; tile?: string }) {
  const segments = logoSegments(size);
  const bar = logoBar(size);
  const radius = (LOGO_TILE_RADIUS / LOGO_VIEWBOX) * size;
  return (
    <View
      style={[
        styles.logoTile,
        { width: size, height: size, borderRadius: radius },
        tile ? { backgroundColor: tile } : null,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {segments.map((seg, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: seg.left,
            top: seg.top,
            width: seg.width,
            height: seg.height,
            borderRadius: seg.radius,
            backgroundColor: colors.apricot,
            transform: [{ rotate: `${seg.angle}deg` }],
          }}
        />
      ))}
      <View
        style={{
          position: "absolute",
          left: bar.left,
          top: bar.top,
          width: bar.width,
          height: bar.height,
          borderRadius: bar.radius,
          backgroundColor: colors.cream,
        }}
      />
      <View style={[styles.logoOutline, { borderRadius: radius }]} pointerEvents="none" />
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
            {noBreak(part.name === "terms" ? t("frame.legalTerms") : t("frame.legalPrivacy"))}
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
  testID,
}: {
  title: string;
  accent: string;
  hint?: string;
  /** Names the screen for the QA flows (`id:`), whatever words the heading uses. */
  testID?: string;
}) {
  const k = useScale();
  return (
    <View style={{ gap: 7 * k, marginBottom: (hint ? 6 : 3) * k }}>
      <Text
        testID={testID}
        style={[styles.heading, { fontSize: m.headingSize * k, lineHeight: m.headingLine * k }]}
        accessibilityRole="header"
      >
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
      {hint ? (
        <Text style={[styles.hint, { fontSize: m.hintSize * k, lineHeight: m.hintLine * k }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** Centred under the button: a grey question and a bold green link ("Create an account"). */
export function SwitchLink({
  question,
  action,
  onPress,
  testID,
}: {
  question?: string;
  action: string;
  onPress: () => void;
  testID?: string;
}) {
  const k = useScale();
  return (
    <PressFeedback
      testID={testID}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={question ? `${question} ${action}` : action}
      // The 44 pt touch height stays; the negative margins pull the text to the
      // drawn gaps (22 pt under the button, 29 pt above the card's edge).
      style={[styles.switchLink, { minHeight: 44 * k, marginTop: -10 * k, marginBottom: -6 * k }]}
    >
      <Text style={[styles.switchText, { fontSize: m.switchSize * k, lineHeight: 20 * k }]}>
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
  },
  circles: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  // Plain low-opacity white: no blur, no gradient.
  circleLight: {
    position: "absolute",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  circleSmall: { position: "absolute", backgroundColor: "rgba(255,255,255,0.08)" },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  // The drawing's back button fill: white at 12% on the green.
  back: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  logoRow: { flexDirection: "row", alignItems: "center" },
  logoText: { flex: 1 },
  brand: { fontFamily: fonts.wordmark, color: colors.cardCream },
  tagline: { color: "rgba(255,255,255,0.8)" },
  // The drawing's tile is the header green itself (sampled #3C5945), set off
  // by a thin lighter outline.
  logoTile: {
    backgroundColor: colors.headerGreen,
  },
  logoOutline: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  // No outline: a soft shadow lifts the card (iOS shadow props, a small
  // Android elevation). No zIndex either: the card is drawn over the green
  // because it comes after it and overlaps it with a negative margin.
  card: {
    backgroundColor: colors.cardCream,
    elevation: 3,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  spacer: { flex: 1, minHeight: 24 },
  legal: {
    paddingHorizontal: 28,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
    color: colors.mutedInk,
  },
  legalLink: { fontWeight: "500", color: colors.ink },
  heading: {
    fontFamily: fonts.displayBold,
    color: colors.ink,
  },
  headingAccent: { fontFamily: fonts.displayBold, color: colors.accentWord },
  hint: { color: colors.mutedInk },
  switchLink: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  switchText: { textAlign: "center", color: colors.mutedInk },
  switchAction: { fontWeight: "700", color: colors.headerGreen },
});
