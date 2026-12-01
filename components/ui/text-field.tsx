import { useState } from "react";
import { Pressable, StyleSheet, View, type TextInputProps, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useT } from "@/lib/i18n/locale-context";
import { colors } from "@/lib/theme";
import { Text, TextInput } from "@/components/ui/text";

/**
 * Labeled text input shared by the onboarding forms. A small SemiBold label
 * sits above a filled field (page background); focused, the field turns white
 * with a 1.5 pt dark border. Errors render inline below the field rather than
 * as a toast. A `secureTextEntry` field gets an eye button to show or hide
 * the password. `labelAction` puts a small link on the label's right (the
 * "Forgot?" on sign-in).
 */
export function TextField({
  label,
  error,
  hint,
  labelAction,
  containerStyle,
  style,
  onFocus,
  onBlur,
  secureTextEntry,
  ...inputProps
}: TextInputProps & {
  label: string;
  error?: string | null;
  /** Plain help under the field, e.g. what to type; an error takes its place. */
  hint?: string;
  labelAction?: { label: string; onPress: () => void };
  containerStyle?: ViewStyle;
}) {
  const t = useT();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const hasError = Boolean(error);

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {labelAction ? (
          <Pressable
            onPress={labelAction.onPress}
            accessibilityRole="button"
            accessibilityLabel={labelAction.label}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 4 }}
            style={styles.labelAction}
          >
            <Text style={styles.labelActionText}>{labelAction.label}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.field, focused && styles.fieldFocused, hasError && styles.fieldError]}>
        <TextInput
          placeholderTextColor={colors.mutedInk}
          accessibilityLabel={label}
          accessibilityHint={hasError ? (error ?? undefined) : hint}
          {...inputProps}
          secureTextEntry={secureTextEntry && !shown}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, inputProps.multiline && styles.inputMultiline, style]}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setShown((s) => !s)}
            accessibilityRole="button"
            accessibilityLabel={shown ? t("frame.hidePassword") : t("frame.showPassword")}
            accessibilityState={{ selected: shown }}
            style={styles.eye}
          >
            <Ionicons
              name={shown ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={colors.mutedInk}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  label: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.headerGreen,
  },
  labelAction: {
    flexShrink: 0,
  },
  labelActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.headerGreen,
  },
  // Both states keep a 1.5 pt border so the field never shifts when focused.
  field: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.sand,
  },
  fieldFocused: {
    borderColor: colors.ink,
    backgroundColor: colors.cardCream,
  },
  // terracottaInk: plain terracottaGold is too faint for an error.
  fieldError: {
    borderColor: colors.terracottaInk,
  },
  input: {
    flex: 1,
    alignSelf: "stretch",
    minHeight: 47,
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.ink,
  },
  // A note box grows with its text and starts at the top.
  inputMultiline: {
    paddingVertical: 12,
    textAlignVertical: "top",
  },
  eye: {
    width: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  error: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.terracottaInk,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.mutedInk,
  },
});
