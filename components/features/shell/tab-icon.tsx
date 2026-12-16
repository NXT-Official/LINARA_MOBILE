import type { ComponentProps } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { pillMetrics, type TabLook } from "@/lib/tab-look";
import { colors } from "@/lib/theme";

/**
 * A tab's outline icon, on the Sage tint pill when the tab is active
 * (reference page 8). The navigator draws the active and the inactive copy of
 * this on top of each other and cross-fades them, which is what fades the pill
 * in; nothing here loops or runs on its own.
 */
export function TabIcon({
  name,
  look,
}: {
  name: ComponentProps<typeof Ionicons>["name"];
  look: TabLook;
}) {
  const { width } = useWindowDimensions();
  const m = pillMetrics(width);
  return (
    <View
      style={[
        styles.pill,
        { width: m.width, height: m.height, borderRadius: m.height / 2 },
        look.pill && styles.on,
      ]}
    >
      <Ionicons name={name} size={m.icon} color={look.color} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: colors.sageTint },
});
