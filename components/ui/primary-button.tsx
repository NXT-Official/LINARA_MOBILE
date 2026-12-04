import { ActivityIndicator, StyleSheet, useWindowDimensions, type ViewStyle } from "react-native";

import { authMetrics, authScale, colors, disabledButton, radii, type } from "@/lib/theme";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

/**
 * Full-width, thumb-friendly action button: header green, white SemiBold
 * words, radius 12, at least 44 pt tall (52 here). One per screen.
 * "secondary" is used for Back/Cancel actions alongside a primary
 * continue/submit button. "quiet" is the one style for Cancel inside a form:
 * muted-ink words on no fill. "danger" is the confirm of a destructive
 * action (sign out, delete): rose words on the rose tint, never the safe green. A button that cannot be pressed yet looks the same
 * everywhere (`disabledButton` in lib/theme.ts). `size="auth"` is the sign-in
 * drawings' button (about 50 pt tall, radius 12, 15 pt words at the drawing's
 * 375 pt width, enlarged by `authScale` for the window); the signed-in screens
 * keep the default size. `size="compact"` is the in-card button of the member
 * drawings (44 pt tall, 14 Bold, radius 12, as wide as its words);
 * `size="pill"` is the small "Request" / "Edit" button (fully rounded, 12 Bold,
 * a 44 pt touch target through `hitSlop`). `variant="off"` is the grey chip
 * of a "Request" with nothing to request; it exists for those two sizes only,
 * and on the others it falls back to "secondary". Pass `disabled` as well when
 * it must not be pressable.
 */
export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  variant: requestedVariant = "primary",
  size = "default",
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "quiet" | "danger" | "off";
  size?: "default" | "auth" | "compact" | "pill";
  style?: ViewStyle;
  /** A stable handle for the QA flows (`id:` selectors), so a copy change does not break them. */
  testID?: string;
}) {
  const small = size === "compact" || size === "pill";
  const variant = requestedVariant === "off" && !small ? "secondary" : requestedVariant;
  const { width } = useWindowDimensions();
  const k = authScale(width);
  const m = authMetrics;
  const auth =
    size === "auth"
      ? {
          button: {
            minHeight: m.buttonHeight * k,
            borderRadius: m.buttonRadius * k,
            marginTop: m.buttonMarginTop * k,
          },
          text: { fontSize: m.buttonTextSize * k },
        }
      : null;
  const isDisabled = Boolean(disabled) || Boolean(loading);
  // A busy button keeps its live colours (spinner on green); only a button
  // that cannot be pressed yet gets the one washed-out look.
  const looksDisabled = Boolean(disabled) && !loading && variant !== "quiet" && variant !== "off";

  return (
    <PressFeedback
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={size === "pill" ? PILL_HIT_SLOP : undefined}
      style={[
        styles.button,
        variant === "primary"
          ? styles.primary
          : variant === "secondary"
            ? styles.secondary
            : variant === "danger"
              ? styles.danger
              : variant === "off"
                ? styles.off
                : styles.quiet,
        size === "compact" && styles.compact,
        size === "pill" && styles.pill,
        auth?.button,
        looksDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={
            variant === "primary"
              ? colors.cardCream
              : variant === "danger"
                ? colors.roseInk
                : colors.pineTeal
          }
        />
      ) : (
        <Text
          style={[
            variant === "primary"
              ? styles.primaryText
              : variant === "secondary"
                ? styles.secondaryText
                : variant === "danger"
                  ? styles.dangerText
                  : variant === "off"
                    ? styles.offText
                    : styles.quietText,
            size === "compact" && styles.compactText,
            size === "pill" && styles.pillText,
            auth?.text,
            looksDisabled && styles.disabledText,
          ]}
        >
          {label}
        </Text>
      )}
    </PressFeedback>
  );
}

/** The pill is about 30 pt tall; this brings its touch target to 44 pt. */
const PILL_HIT_SLOP = { top: 7, bottom: 7, left: 4, right: 4 } as const;

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  primary: {
    backgroundColor: colors.headerGreen,
  },
  secondary: {
    backgroundColor: colors.cardCream,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quiet: {
    backgroundColor: "transparent",
  },
  danger: {
    backgroundColor: colors.roseChip,
  },
  dangerText: {
    color: colors.roseInk,
    fontWeight: "600",
    fontSize: 15,
    textAlign: "center",
  },
  // Same fill and label for both variants, no outline: one disabled look.
  disabled: {
    backgroundColor: disabledButton.background,
    borderWidth: 0,
  },
  disabledText: {
    color: disabledButton.label,
  },
  primaryText: {
    color: colors.cardCream,
    fontWeight: "600",
    fontSize: 15,
    textAlign: "center",
  },
  off: {
    backgroundColor: colors.greyChip,
    borderWidth: 0,
  },
  offText: {
    color: colors.mutedInk,
    textAlign: "center",
  },
  // The drawn in-card button: hugs its words, 44 pt tall.
  compact: {
    alignSelf: "flex-start",
    minHeight: 44,
    borderRadius: radii.button,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  compactText: {
    fontFamily: type.button.fontFamily,
    fontWeight: "normal",
    fontSize: type.button.fontSize,
    lineHeight: type.button.lineHeight,
  },
  // The small "Request" / "Edit" button; `minWidth` keeps a short word tappable.
  pill: {
    alignSelf: "flex-start",
    minHeight: 30,
    minWidth: 44,
    borderRadius: radii.chip,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  pillText: {
    fontFamily: type.chip.fontFamily,
    fontWeight: "normal",
    fontSize: 12,
    lineHeight: 16,
  },
  quietText: {
    color: colors.mutedInk,
    fontWeight: "500",
    fontSize: 15,
    textAlign: "center",
  },
  secondaryText: {
    color: colors.ink,
    fontWeight: "600",
    fontSize: 15,
    textAlign: "center",
  },
});
