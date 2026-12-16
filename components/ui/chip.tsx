import type { ComponentProps } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, type } from "@/lib/theme";
import { Text } from "@/components/ui/text";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Variant = "green" | "apricot" | "grey" | "rose" | "onGreen";

const FILL: Record<Variant, string> = {
  green: colors.headerGreen,
  apricot: colors.apricotTint,
  grey: colors.greyChip,
  rose: colors.roseChip,
  // White at 16% over the header green: the shift chips of the Today header.
  onGreen: "rgba(255,255,255,0.16)",
};
const INK: Record<Variant, string> = {
  green: colors.cardCream,
  apricot: colors.apricotDeep,
  grey: colors.mutedInk,
  rose: colors.roseInk,
  onGreen: colors.cardCream,
};

/**
 * A small rounded label (reference page 9): `green` for Today, `apricot` for
 * things that need attention ("Running low", "Event prep"), `grey` for repeats
 * ("Every day"), `rose` for "On hold", `onGreen` for the translucent shift chips
 * on the green header ("7 AM – 7 PM", optional leading `icon`). Bold, 11 pt
 * (`small` for 10 pt). Not pressable.
 */
export function Chip({
  label,
  variant = "grey",
  icon,
  small,
  style,
  testID,
}: {
  label: string;
  variant?: Variant;
  icon?: IconName;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const t = small ? type.chipSmall : type.chip;
  return (
    <View testID={testID} style={[styles.chip, { backgroundColor: FILL[variant] }, style]}>
      {icon ? <Ionicons name={icon} size={t.fontSize + 2} color={INK[variant]} /> : null}
      <Text
        style={{
          fontFamily: t.fontFamily,
          fontSize: t.fontSize,
          lineHeight: t.lineHeight,
          color: INK[variant],
          flexShrink: 1,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.chip,
  },
});
