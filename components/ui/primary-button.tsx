import { ActivityIndicator, StyleSheet, useWindowDimensions, type ViewStyle } from "react-native";

import { authMetrics, authScale, colors, disabledButton } from "@/lib/theme";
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
 * keep the default size.
 */
export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  variant = "primary",
  size = "default",
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  size?: "default" | "auth";
  style?: ViewStyle;
  /** A stable handle for the QA flows (`id:` selectors), so a copy change does not break them. */
  testID?: string;
}) {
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
  const looksDisabled = Boolean(disabled) && !loading && variant !== "quiet";

  return (
    <PressFeedback
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.button,
        variant === "primary"
          ? styles.primary
          : variant === "secondary"
            ? styles.secondary
            : variant === "danger"
              ? styles.danger
              : styles.quiet,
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
                  : styles.quietText,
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
