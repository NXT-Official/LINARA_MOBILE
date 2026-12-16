import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, type } from "@/lib/theme";
import { CATEGORY_KEY, rowActions, stockState, unitFor } from "@/lib/pantry";
import { groupByShelf, isRunningLow, minimumLine } from "@/lib/pantry-row";
import { PANTRY_CATEGORIES, type PantryItemRow } from "@/services/api/pantry";

import { ItemForm, type ItemFormValues } from "./item-form";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { useBackToClose } from "@/hooks/use-back-to-close";
import { editFormIsShown } from "@/lib/form-open";
import { useT } from "@/lib/i18n/locale-context";

/**
 * Pantry stock (roadmap Story 8, step 1), one card with a line per item.
 * She keeps the counts herself (plan.md §2.5's Cook; client feedback
 * 2026-10-02): − and + step the count, tapping the name edits the item.
 * "Ubos na" says the most common thing about stock in one tap: it's gone, put
 * it on the palengke list. Deleting an item stays with the manager, on the web.
 *
 * Without `canManage` (she buys from the list but doesn't keep the pantry,
 * ../LINARA/supabase/add-pantry-roles.sql) the list is to look at, and
 * "Ubos na" is the one thing she can do: say something ran out.
 */
export function PantryStockList({
  items,
  empty,
  canManage,
  listedIds,
  savingId,
  onStep,
  onEdit,
  onList,
  onMarkOut,
}: {
  items: PantryItemRow[];
  /** The empty state's words; the list says "empty" itself when this is left out. */
  empty?: { heading: string; accent?: string; lines: string[]; testID?: string };
  /** She keeps the pantry: counts, edits, listing. Otherwise only "Ubos na". */
  canManage: boolean;
  /** Pantry items already waiting on the palengke list. */
  listedIds: Set<string>;
  savingId: string | null;
  onStep: (item: PantryItemRow, delta: number) => void;
  onEdit: (item: PantryItemRow, values: ItemFormValues, done: () => void) => void;
  onList: (item: PantryItemRow) => void;
  onMarkOut: (item: PantryItemRow, alreadyListed: boolean) => void;
}) {
  const t = useT();
  const [editingId, setEditingId] = useState<string | null>(null);
  // Only while the form is rendered: a filtered-out item leaves no form for Back to close.
  useBackToClose(
    editFormIsShown(editingId, items),
    () => setEditingId(null),
    savingId === editingId,
  );

  if (items.length === 0) {
    const e = empty ?? {
      heading: t("pantry.emptyPantryHeading"),
      accent: t("pantry.emptyPantryAccent"),
      lines: [t("pantry.walangLamanSaPantryList")],
    };
    return (
      <Card testID={e.testID}>
        <EmptyState heading={e.heading} accent={e.accent} lines={e.lines} />
      </Card>
    );
  }

  // One white card per shelf, once there is more than one; a lone shelf needs no heading.
  const groups = groupByShelf(items, PANTRY_CATEGORIES);
  return (
    <View style={styles.groups}>
      {groups.map((group) => (
        <Card key={group.category} testID={`pantry-group-${group.category}`}>
          {groups.length > 1 && (
            <Text style={styles.groupLabel}>
              {CATEGORY_KEY[group.category as keyof typeof CATEGORY_KEY]
                ? t(CATEGORY_KEY[group.category as keyof typeof CATEGORY_KEY]).toUpperCase()
                : group.category.toUpperCase()}
            </Text>
          )}
          {group.items.map((item, index) => {
            if (editingId === item.id) {
              return (
                <View key={item.id} style={[styles.editWrap, index > 0 && styles.divider]}>
                  <ItemForm
                    kind="pantry"
                    initial={item}
                    submitLabel="I-save"
                    saving={savingId === item.id}
                    onSubmit={(values) => onEdit(item, values, () => setEditingId(null))}
                    onCancel={() => setEditingId(null)}
                  />
                </View>
              );
            }
            const state = stockState(item);
            const low = state !== "out" && isRunningLow(item.qty, item.par);
            const minimum = minimumLine(item.par, item.unit);
            const listed = listedIds.has(item.id);
            const offers = rowActions(state, listed, canManage);
            const saving = savingId === item.id;
            return (
              <View
                key={item.id}
                testID={`pantry-row-${item.id}`}
                style={[styles.row, index > 0 && styles.divider]}
              >
                <View style={styles.rowTop}>
                  <Pressable
                    style={styles.rowMain}
                    disabled={!canManage}
                    onPress={() => setEditingId(item.id)}
                    accessibilityRole={canManage ? "button" : undefined}
                    accessibilityHint={canManage ? t("pantry.ayusinAngItem") : undefined}
                  >
                    <View style={styles.nameRow}>
                      <Text style={styles.name}>{item.name}</Text>
                      {state === "out" ? (
                        <Chip
                          testID={`pantry-out-chip-${item.id}`}
                          label={t("stock.out")}
                          variant="rose"
                        />
                      ) : low ? (
                        <Chip
                          testID={`pantry-low-chip-${item.id}`}
                          label={t("stock.low")}
                          variant="apricot"
                        />
                      ) : null}
                    </View>
                    {minimum ? (
                      <Text style={styles.parText}>
                        {minimum.unit
                          ? t("pantry.keepAtLeast", { par: minimum.amount, unit: minimum.unit })
                          : t("pantry.keepAtLeastNoUnit", { par: minimum.amount })}
                      </Text>
                    ) : null}
                  </Pressable>
                  {canManage ? (
                    <View style={styles.stepper}>
                      <Pressable
                        testID={`pantry-step-minus-${item.id}`}
                        accessibilityRole="button"
                        hitSlop={STEP_HIT_SLOP}
                        onPress={() => onStep(item, -1)}
                        disabled={item.qty <= 0}
                        accessibilityState={{ disabled: item.qty <= 0 }}
                        accessibilityLabel={t("pantry.bawasanAng", { name: item.name })}
                        style={({ pressed }) => [
                          styles.stepButton,
                          item.qty <= 0 && styles.stepDisabled,
                          pressed && styles.stepPressed,
                        ]}
                      >
                        <Ionicons name="remove" size={16} color={colors.ink} />
                      </Pressable>
                      <Text style={styles.qtyText}>
                        {item.qty}{" "}
                        <Text style={styles.unitText}>{unitFor(item.qty, item.unit)}</Text>
                      </Text>
                      <Pressable
                        testID={`pantry-step-plus-${item.id}`}
                        accessibilityRole="button"
                        hitSlop={STEP_HIT_SLOP}
                        onPress={() => onStep(item, 1)}
                        accessibilityLabel={t("pantry.dagdaganAng", { name: item.name })}
                        style={({ pressed }) => [styles.stepButton, pressed && styles.stepPressed]}
                      >
                        <Ionicons name="add" size={16} color={colors.ink} />
                      </Pressable>
                    </View>
                  ) : (
                    <Text style={styles.qtyText}>
                      {item.qty} <Text style={styles.unitText}>{unitFor(item.qty, item.unit)}</Text>
                    </Text>
                  )}
                </View>

                <View style={styles.actions}>
                  {offers.listedNote && (
                    <Text style={styles.listedText}>{t("pantry.nasaPalengkeListNa")}</Text>
                  )}
                  {offers.list && (
                    <Pressable
                      testID={`pantry-add-to-list-${item.id}`}
                      accessibilityRole="button"
                      onPress={() => onList(item)}
                      disabled={saving}
                      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                      style={styles.action}
                      accessibilityLabel={t("pantry.ilagayAngSaPalengkeList", { name: item.name })}
                    >
                      <Ionicons name="cart-outline" size={15} color={colors.pineTeal} />
                      <Text style={styles.actionText}>{t("pantry.ilistaSaPalengke")}</Text>
                    </Pressable>
                  )}
                  {offers.markOut && (
                    <Pressable
                      testID={`pantry-all-gone-${item.id}`}
                      accessibilityRole="button"
                      onPress={() => onMarkOut(item, listed)}
                      disabled={saving}
                      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                      style={styles.action}
                      accessibilityLabel={t("pantry.ubosNaAng", { name: item.name })}
                      accessibilityHint={
                        listed
                          ? t("pantry.gagawingZeroAngBilang")
                          : t("pantry.gagawingZeroAtIlilistaSa")
                      }
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={15}
                        color={colors.terracottaInk}
                      />
                      <Text style={[styles.actionText, styles.actionOut]}>
                        {t("pantry.ubosNa")}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </Card>
      ))}
    </View>
  );
}

// 32 pt pill buttons plus 6 pt each side: a 44 pt target.
const STEP_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 } as const;

const styles = StyleSheet.create({
  groups: { gap: 8 },
  groupLabel: {
    ...type.cardLabel,
    color: colors.mutedInk,
    paddingBottom: 4,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.neutralTint,
  },
  editWrap: {
    paddingVertical: 10,
  },
  row: {
    paddingVertical: 10,
    gap: 4,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  name: {
    ...type.item,
    color: colors.ink,
  },
  parText: {
    ...type.small,
    color: colors.mutedInk,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
  },
  listedText: {
    ...type.small,
    color: colors.mutedInk,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  actionText: {
    ...type.chip,
    fontSize: 12,
    color: colors.pineTeal,
  },
  actionOut: {
    color: colors.terracottaInk,
  },
  // The one grey pill: "−  2 pcs  +".
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    height: 32,
    borderRadius: 999,
    backgroundColor: colors.greyChip,
    paddingHorizontal: 2,
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  stepPressed: {
    backgroundColor: colors.neutralTint,
  },
  stepDisabled: {
    opacity: 0.4,
  },
  qtyText: {
    minWidth: 44,
    textAlign: "center",
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.ink,
  },
  unitText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.ink,
  },
});
