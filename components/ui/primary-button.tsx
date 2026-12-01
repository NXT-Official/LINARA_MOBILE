import { ActivityIndicator, StyleSheet, type ViewStyle } from "react-native";

import { colors } from "@/lib/theme";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

/**
 * Full-width, thumb-friendly action button: header green, white SemiBold
 * words, radius 12, at least 44 pt tall (52 here). One per screen.
 * "secondary" is used for Back/Cancel actions alongside a primary
 * continue/submit button.
 */
export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  variant = "primary",
  style,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  style?: ViewStyle;
}) {
  const isDisabled = Boolean(disabled) || Boolean(loading);

  return (
    <PressFeedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.button,
        variant === "primary" ? styles.primary : styles.secondary,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? colors.cardCream : colors.pineTeal} />
      ) : (
        <Text style={variant === "primary" ? styles.primaryText : styles.secondaryText}>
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
  disabled: {
    opacity: 0.5,
  },
  primaryText: {
    color: colors.cardCream,
    fontWeight: "600",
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
