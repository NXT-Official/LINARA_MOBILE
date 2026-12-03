import { useState } from "react";
import { StyleSheet, View, type TextInputProps } from "react-native";

import { colors, placeholderColor, radii, type } from "@/lib/theme";
import { SELECTION_COLOR } from "@/components/ui/text-field";
import { Text, TextInput } from "@/components/ui/text";

/**
 * The My pay form field (member reference): a label, then a 12 pt radius box
 * filled #F5F6F3 before she types, white with a header green border while
 * focused, a rose border for an error. Both states keep a 1.5 pt border so
 * nothing shifts on focus.
 */
export function PayField({
  label,
  error,
  hint,
  onFocus,
  onBlur,
  style,
  ...inputProps
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused, hasError && styles.boxError]}>
        <TextInput
          placeholderTextColor={placeholderColor}
          selectionColor={SELECTION_COLOR}
          cursorColor={colors.headerGreen}
          selectionHandleColor={colors.headerGreen}
          accessibilityLabel={label}
          accessibilityHint={hasError ? (error ?? undefined) : hint}
          {...inputProps}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
        />
      </View>
      {error ? (
        <Text
          style={styles.error}
          accessibilityLiveRegion="polite"
          testID={inputProps.testID ? `${inputProps.testID}-error` : undefined}
        >
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { ...type.item, color: colors.ink },
  box: {
    minHeight: 48,
    borderRadius: radii.input,
    borderWidth: 1.5,
    borderColor: colors.neutralTint,
    backgroundColor: colors.sand,
    justifyContent: "center",
  },
  boxFocused: { borderColor: colors.headerGreen, backgroundColor: colors.cardCream },
  boxError: { borderColor: colors.apricotDeep },
  input: {
    ...type.body,
    minHeight: 45,
    paddingHorizontal: 14,
    color: colors.ink,
  },
  error: { ...type.small, color: colors.apricotDeep },
  hint: { ...type.small, color: colors.mutedInk },
});
