import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useT } from "@/lib/i18n/locale-context";
import { colors, type } from "@/lib/theme";
import type { Workplaces } from "@/hooks/use-workplaces";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Text } from "@/components/ui/text";

/**
 * The household switcher as a bottom sheet, for a member who works in more
 * than one house (reference page 6, "Household switcher"). Same data as the
 * Today chips (`useWorkplaces`): "All houses" (what Today shows; the pantry
 * then uses her home house) and one row per house.
 */
export function HouseSheet({
  visible,
  onClose,
  places,
}: {
  visible: boolean;
  onClose: () => void;
  places: Workplaces;
}) {
  const t = useT();
  const rows = [
    { key: "all", label: t("today.lahatNgBahay") },
    ...places.workplaces.map((w) => ({ key: w.householdId, label: w.name })),
  ];
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t("shell.switchTitle")}
      testID="house-sheet"
    >
      <View>
        {rows.map((row) => {
          const selected = row.key === places.house;
          return (
            <Pressable
              key={row.key}
              testID={`house-option-${row.key}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                places.setHouse(row.key);
                onClose();
              }}
              style={styles.row}
            >
              <Text style={[selected ? type.item : type.body, styles.label]} numberOfLines={2}>
                {row.label}
              </Text>
              {selected ? <Ionicons name="checkmark" size={20} color={colors.headerGreen} /> : null}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutralTint,
  },
  label: { flex: 1, color: colors.ink },
});
