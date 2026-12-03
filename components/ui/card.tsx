import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { colors, radii, space } from "@/lib/theme";

/**
 * The member card (reference page 10): white, radius 17, 12 pt padding, a
 * 1 pt #E4E8E1 border and a very soft shadow (elevation 1 on Android). `tone`
 * washes it sage or apricot for a pantry-locked or rest-day card. Cards sit
 * `space.cardGap` (8 pt) apart; the parent sets that gap.
 */
export function Card({
  children,
  tone,
  style,
  testID,
}: {
  children?: ReactNode;
  tone?: "sage" | "apricot";
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        tone === "sage" && styles.sage,
        tone === "apricot" && styles.apricot,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardCream,
    borderRadius: radii.card,
    padding: space.cardPadding,
    borderWidth: 1,
    borderColor: colors.neutralTint,
    elevation: 1,
    shadowColor: colors.ink,
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  sage: { backgroundColor: colors.sageTint },
  apricot: { backgroundColor: colors.apricotTint },
});
