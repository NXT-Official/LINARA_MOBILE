import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, type } from "@/lib/theme";
import { AccentText } from "@/components/ui/accent-text";
import { Text } from "@/components/ui/text";

/**
 * "No tasks yet" (reference pages 6 and 12): a sage tint rounded square with a
 * tick-circle icon, a heading with one accent word and one or two muted lines.
 * `tone="apricot"` is the locked Pantry look. If `accent` is not in `heading`
 * the heading renders plain. Centred, so any language fits.
 */
export function EmptyState({
  heading,
  accent,
  lines,
  icon = "checkmark-circle-outline",
  tone = "sage",
  testID,
}: {
  heading: string;
  accent?: string;
  lines: string[];
  icon?: ComponentProps<typeof Ionicons>["name"];
  tone?: "sage" | "apricot";
  testID?: string;
}) {
  const apricot = tone === "apricot";
  return (
    <View testID={testID} style={styles.wrap}>
      <View
        style={[styles.tile, { backgroundColor: apricot ? colors.apricotTint : colors.sageTint }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons name={icon} size={26} color={apricot ? colors.apricotDeep : colors.headerGreen} />
      </View>
      <AccentText text={heading} accent={accent} style={[type.cardTitle, styles.heading]} />
      {lines.map((line, i) => (
        <Text key={`${i}-${line}`} style={[type.small, styles.line]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: 20, paddingHorizontal: 12, gap: 4 },
  tile: {
    width: 56,
    height: 56,
    borderRadius: radii.button + 4,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  heading: { textAlign: "center" },
  line: { color: colors.mutedInk, textAlign: "center" },
});
