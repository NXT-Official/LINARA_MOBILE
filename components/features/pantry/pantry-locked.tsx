import { ScrollView, StyleSheet, View } from "react-native";

import { useT } from "@/lib/i18n/locale-context";
import { colors, radii, space, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";

/**
 * Pantry when her household's plan leaves it out (reference page 12): an
 * apricot icon tile, the heading, one muted line, and a grey box saying only
 * the household manager can change the plan. No prices and no upgrade button:
 * members never pay. Shown under the green header by the Pantry route.
 */
export function PantryLocked() {
  const t = useT();
  return (
    <ScrollView testID="pantry-locked" style={styles.screen} contentContainerStyle={styles.content}>
      <Card>
        <EmptyState
          tone="apricot"
          icon="basket-outline"
          heading={t("shell.pantryLockedHeading")}
          lines={[t("shell.pantryLockedLine")]}
        />
        <View style={styles.box}>
          <Text style={[type.item, styles.boxTitle]}>{t("shell.pantryLockedBoxTitle")}</Text>
          <Text style={[type.small, styles.boxBody]}>{t("shell.pantryLockedBoxBody")}</Text>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  content: { padding: space.screenSide, gap: space.cardGap },
  box: {
    gap: 2,
    padding: space.cardPadding,
    borderRadius: radii.button,
    backgroundColor: colors.greyChip,
  },
  boxTitle: { color: colors.ink },
  boxBody: { color: colors.mutedInk },
});
