import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PrimaryButton } from "@/components/ui/primary-button";
import type { GroceryItemRow, GroceryRun } from "@/services/api/grocery";

import { runDay } from "./run-card";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";

/**
 * A pantry lead's run that isn't out yet: a draft she can send to a manager
 * for approval (the manager sets the cash), or one waiting for that, which
 * she can take back. A line can go back to Kailangan.
 */
export function LeadRunCard({
  run,
  items,
  busy,
  onSubmit,
  onWithdraw,
  onDelete,
  onBackToPool,
}: {
  run: GroceryRun;
  items: GroceryItemRow[];
  busy: boolean;
  onSubmit: () => void;
  onWithdraw: () => void;
  onDelete: () => void;
  onBackToPool: (item: GroceryItemRow) => void;
}) {
  const t = useT();
  const pending = run.status === "pending";
  const confirmDelete = () =>
    Alert.alert(
      t("pantry.burahinAng", { title: run.title }),
      t("pantry.babalikSaKailanganAngMga"),
      [
        { text: "Kanselahin", style: "cancel" },
        { text: "Burahin", style: "destructive", onPress: onDelete },
      ],
      { cancelable: true },
    );

  return (
    <Card style={styles.card} testID={`pantry-lead-run-${run.id}`}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>{run.title}</Text>
          <Text style={styles.sub}>
            {[run.shopOn && runDay(run.shopOn), `${items.length} item`].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Chip
          variant={pending ? "apricot" : "grey"}
          label={pending ? t("pantry.hinihintayAngManager") : t("pantry.draft")}
        />
      </View>

      <View style={styles.list}>
        {items.map((g) => (
          <View key={g.id} style={styles.row}>
            <Text style={styles.itemName} numberOfLines={1}>
              {g.name}
            </Text>
            <Text style={styles.itemQty}>
              {g.qty} {g.unit}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => onBackToPool(g)}
              hitSlop={8}
              disabled={busy}
              accessibilityLabel={t("pantry.ibalikSaKailanganAng", { name: g.name })}
              style={styles.iconButton}
            >
              <Ionicons name="arrow-undo-outline" size={18} color={colors.mutedInk} />
            </Pressable>
          </View>
        ))}
        {items.length === 0 && <Text style={styles.sub}>{t("pantry.walaPangNakalista")}</Text>}
      </View>

      {pending ? (
        <>
          <Text style={styles.sub}>{t("pantry.angManagerAngMagA")}</Text>
          <PrimaryButton
            label={t("pantry.bawiin")}
            variant="secondary"
            size="compact"
            onPress={onWithdraw}
            loading={busy}
          />
        </>
      ) : (
        <View style={styles.actions}>
          <PrimaryButton
            label={t("pantry.burahin")}
            variant="secondary"
            size="compact"
            onPress={confirmDelete}
            disabled={busy}
            style={styles.action}
          />
          <PrimaryButton
            label={t("pantry.ipaApprove")}
            size="compact"
            onPress={onSubmit}
            loading={busy}
            disabled={items.length === 0}
            style={styles.action}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  headText: {
    flex: 1,
  },
  title: {
    ...type.cardTitle,
    color: colors.ink,
  },
  sub: {
    ...type.small,
    marginTop: 2,
    color: colors.mutedInk,
  },
  list: {
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 36,
  },
  itemName: {
    ...type.item,
    flex: 1,
    color: colors.ink,
  },
  itemQty: {
    ...type.small,
    color: colors.mutedInk,
  },
  iconButton: {
    padding: 6,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  action: {
    flex: 1,
  },
});
