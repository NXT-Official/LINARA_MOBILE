import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, type } from "@/lib/theme";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";

/**
 * "Something wrong? Tell your manager" (reference page 10): an apricot tint
 * strip, a flag icon and Bold apricot-deep words, one line at normal sizes (a
 * long translation wraps rather than being cut). The whole strip presses.
 */
export function HelpStrip({
  label,
  onPress,
  icon = "flag-outline",
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: ComponentProps<typeof Ionicons>["name"];
  disabled?: boolean;
  testID?: string;
}) {
  const ring = useFocusRing();
  return (
    <PressFeedback
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      {...ring.handlers}
      style={[styles.strip, disabled && styles.disabled, ring.style]}
    >
      <View style={styles.icon}>
        <Ionicons name={icon} size={16} color={colors.apricotDeep} />
      </View>
      <Text style={[type.cardTitle, styles.text]}>{label}</Text>
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.button,
    backgroundColor: colors.apricotTint,
  },
  disabled: { opacity: 0.5 },
  icon: { width: 16 },
  text: { flex: 1, color: colors.apricotDeep, fontSize: 13, lineHeight: 18 },
});
