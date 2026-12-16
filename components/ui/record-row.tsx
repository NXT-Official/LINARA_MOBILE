import { StyleSheet, View } from "react-native";

import { colors, type } from "@/lib/theme";
import { Text } from "@/components/ui/text";

/**
 * A My record row (reference page 10): label on the left in Regular, value on
 * the right in Bold, an optional #E4E8E1 line under it. A long value wraps onto
 * more lines and is never cut. Neither side is selectable.
 */
export function RecordRow({
  label,
  value,
  divider,
  testID,
}: {
  label: string;
  value: string;
  divider?: boolean;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.row, divider && styles.divider]}
    >
      <Text selectable={false} style={[styles.label, type.body]}>
        {label}
      </Text>
      <Text selectable={false} style={[styles.value, type.item]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.neutralTint },
  label: { color: colors.mutedInk, flexShrink: 0, maxWidth: "45%" },
  value: { color: colors.ink, flex: 1, textAlign: "right" },
});
