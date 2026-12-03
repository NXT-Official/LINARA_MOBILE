import { useState, type Ref } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInput as NativeTextInput,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useT } from "@/lib/i18n/locale-context";
import { authMetrics, authScale, colors, focusRing, placeholderColor, radii } from "@/lib/theme";
import { Text, TextInput } from "@/components/ui/text";

/** The header green at about a third strength: selected words stay readable. */
export const SELECTION_COLOR = "#3D5A4559";

/**
 * Labeled text input shared by the onboarding forms. A small Medium near-black
 * label sits above a filled field (page background); focused, the field turns
 * white with a 1.5 pt header green border. The cursor and selection are the
 * header green. Errors render inline below the field rather than
 * as a toast. A `secureTextEntry` field gets an eye button to show or hide
 * the password. `labelAction` puts a small link on the label's right (the
 * "Forgot?" on sign-in). `size="auth"` is the sign-in drawings' field: sizes
 * measured from them and enlarged to the window's width (`authScale`), and
 * a focused field shows a dark green border inside a grey halo ring (an outer
 * wrapper's fill, which Android draws, unlike a coloured shadow). The wrapper
 * has padding and an equal negative margin, so the field's layout size never
 * changes when the halo appears. The signed-in screens keep the default size.
 */
export function TextField({
  label,
  error,
  hint,
  labelAction,
  containerStyle,
  size = "default",
  style,
  onFocus,
  onBlur,
  secureTextEntry,
  inputRef,
  ...inputProps
}: TextInputProps & {
  /** The input itself, to focus it from outside (back to the code field after an error). */
  inputRef?: Ref<NativeTextInput>;
  label: string;
  error?: string | null;
  /** Plain help under the field, e.g. what to type; an error takes its place. */
  hint?: string;
  labelAction?: { label: string; onPress: () => void; testID?: string };
  containerStyle?: ViewStyle;
  size?: "default" | "auth";
}) {
  const t = useT();
  const { width } = useWindowDimensions();
  const auth = size === "auth";
  const k = authScale(width);
  const a = auth ? authStyles(k) : null;
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const hasError = Boolean(error);

  return (
    <View style={[styles.container, a?.container, containerStyle]}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, a?.label]}>{label}</Text>
        {labelAction ? (
          <Pressable
            testID={labelAction.testID}
            onPress={labelAction.onPress}
            accessibilityRole="button"
            accessibilityLabel={labelAction.label}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 4 }}
            style={styles.labelAction}
          >
            <Text style={[styles.labelActionText, a?.label]}>{labelAction.label}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={a?.halo}>
        <View style={a ? a.haloFill(focused && !hasError) : undefined}>
          <View
            style={[
              styles.field,
              a?.field,
              focused && (a ? a.fieldFocused : styles.fieldFocused),
              hasError && styles.fieldError,
            ]}
          >
            <TextInput
              ref={inputRef}
              placeholderTextColor={placeholderColor}
              selectionColor={SELECTION_COLOR}
              cursorColor={colors.headerGreen}
              selectionHandleColor={colors.headerGreen}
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
              style={[styles.input, a?.input, inputProps.multiline && styles.inputMultiline, style]}
            />
            {secureTextEntry ? (
              <Pressable
                onPress={() => setShown((s) => !s)}
                accessibilityRole="button"
                accessibilityLabel={shown ? t("frame.hidePassword") : t("frame.showPassword")}
                accessibilityState={{ selected: shown }}
                style={[styles.eye, a?.eye]}
              >
                <Ionicons
                  name={shown ? "eye-off-outline" : "eye-outline"}
                  size={Math.round(20 * (auth ? k : 1))}
                  color={colors.mutedInk}
                />
              </Pressable>
            ) : null}
          </View>
        </View>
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

/**
 * The auth size, from lib/theme `authMetrics` times the window's scale. The
 * halo wrapper is always there (transparent when not focused) so focusing
 * changes colours only, never sizes.
 */
function authStyles(k: number) {
  const m = authMetrics;
  const H = focusRing.haloWidth;
  const radius = m.fieldRadius * k;
  return {
    container: { gap: m.labelGap * k },
    label: { fontSize: m.labelSize * k },
    // Negative margin cancels the padding: the field keeps its own layout box.
    halo: { margin: -H },
    // The fill itself carries the padding, so the colour reaches H beyond the
    // field on every side and its larger radius follows the field's corners.
    haloFill: (on: boolean) => ({
      padding: H,
      borderRadius: radius + H,
      backgroundColor: on ? focusRing.halo : "transparent",
    }),
    field: { minHeight: m.fieldHeight * k, borderRadius: radius },
    fieldFocused: { borderColor: focusRing.border, backgroundColor: colors.cardCream },
    input: {
      minHeight: m.fieldHeight * k - 2 * focusRing.borderWidth,
      paddingHorizontal: m.fieldPadX * k,
      fontSize: m.inputSize * k,
    },
    eye: { marginRight: 3 * k },
  };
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
    fontSize: 13,
    fontWeight: "500",
    color: colors.ink,
  },
  labelAction: {
    flexShrink: 0,
  },
  labelActionText: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.headerGreen,
  },
  // Both states keep a 1.5 pt border so the field never shifts when focused.
  field: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    borderRadius: radii.input,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.sand,
  },
  fieldFocused: {
    borderColor: colors.headerGreen,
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

/** The label and the box of a field, for other inputs in the same form (date and time pickers). */
export const fieldChrome = { label: styles.label, box: styles.field, text: styles.input };
