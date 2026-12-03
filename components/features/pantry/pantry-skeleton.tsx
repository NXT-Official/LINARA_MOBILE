import { StyleSheet, View } from "react-native";

import { colors } from "@/lib/theme";
import { Card } from "@/components/ui/card";

/**
 * Placeholder bars of the final row size while a list loads, so nothing
 * shifts when it arrives. Still, not pulsing: motion here would carry no meaning.
 */
export function PantrySkeleton({ rows = 3, testID }: { rows?: number; testID?: string }) {
  return (
    <Card testID={testID}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} style={[styles.row, i > 0 && styles.divider]}>
            <View style={styles.text}>
              <View style={[styles.bar, styles.name]} />
              <View style={[styles.bar, styles.sub]} />
            </View>
            <View style={[styles.bar, styles.pill]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.neutralTint },
  text: { flex: 1, gap: 6 },
  bar: { borderRadius: 999, backgroundColor: colors.greyChip },
  name: { height: 13, width: "40%" },
  sub: { height: 11, width: "60%" },
  pill: { height: 32, width: 96 },
});
