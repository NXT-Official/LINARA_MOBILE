import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors } from "@/lib/theme";
import {
  MAX_PRICE_TEXT,
  formatPriceInput,
  priceErrorKey,
  readPrice,
  sanitizePriceInput,
} from "@/lib/price-input";
import type { GroceryItemRow } from "@/services/api/grocery";

import { ItemForm, type ItemFormValues } from "./item-form";
import { Text, TextInput } from "@/components/ui/text";
import { useBackToClose } from "@/hooks/use-back-to-close";
import { editFormIsShown } from "@/lib/form-open";
import { useT } from "@/lib/i18n/locale-context";

/**
 * Keyed by `item.actualCost` from the parent map (see PalengkeChecklist
 * below) so an external cost change (e.g. a query refetch after another
 * device edits it) remounts this field with a fresh draft instead of
 * syncing via a set-state-in-effect, which eslint-config-expo's
 * react-hooks rules flag as a cascading-render risk.
 */
function CostField({
  item,
  onCost,
}: {
  item: GroceryItemRow;
  onCost: (cost: number | null) => void;
}) {
  const t = useT();
  const saved = item.actualCost != null ? formatPriceInput(item.actualCost) : "";
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState<string | null>(null);

  // A valid price is saved exactly as before. A bad one is said so under the
  // field and stays on screen to be fixed, instead of silently going back to
  // the saved price (QA 2026-12-02 F-05).
  const commit = () => {
    const reading = readPrice(draft);
    if (reading.kind === "empty") {
      setError(null);
      onCost(null);
    } else if (reading.kind === "ok") {
      setError(null);
      onCost(reading.value);
    } else {
      setError(
        t(
          priceErrorKey(reading.reason),
          reading.reason === "tooBig" ? { max: MAX_PRICE_TEXT } : undefined,
        ),
      );
    }
  };

  return (
    <View style={styles.costBlock}>
      <View style={styles.costField}>
        <Text style={styles.costPeso}>{t("pantry.text")}</Text>
        <TextInput
          testID={`grocery-price-${item.id}`}
          value={draft}
          onChangeText={(text) => {
            setDraft(sanitizePriceInput(text));
            setError(null);
          }}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType="decimal-pad"
          placeholder="—"
          placeholderTextColor={colors.mutedInk}
          accessibilityHint={error ?? undefined}
          style={[styles.costInput, error ? styles.costInputError : null]}
        />
      </View>
      {error ? (
        <Text style={styles.costError} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The active Palengke shopping checklist (roadmap Story 8, step 2).
 * Checking an item off marks it bought and reveals a cost field, which
 * feeds the BudgetBar's spent total. Before it's bought, an item can be
 * fixed (tap its name) or taken off the list -- by whoever keeps the pantry
 * (`canEdit`); someone who only buys from the list ticks and prices.
 */
export function PalengkeChecklist({
  items,
  emptyText,
  canEdit,
  savingId,
  onToggle,
  onCost,
  onEdit,
  onRemove,
}: {
  items: GroceryItemRow[];
  /** Shown when nothing matches, e.g. while searching. */
  emptyText?: string;
  /** She keeps the pantry, so can fix and remove lines, not just tick them. */
  canEdit: boolean;
  /** The item whose edit is saving, so its form can say so. */
  savingId: string | null;
  onToggle: (item: GroceryItemRow) => void;
  onCost: (item: GroceryItemRow, cost: number | null) => void;
  onEdit: (item: GroceryItemRow, values: ItemFormValues, done: () => void) => void;
  onRemove: (item: GroceryItemRow) => void;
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
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyText}>{emptyText ?? t("pantry.walangLamanAngPalengkeList")}</Text>
      </View>
    );
  }

  const confirmRemove = (item: GroceryItemRow) =>
    Alert.alert(
      t("pantry.tanggalinAng", { name: item.name }),
      t("pantry.mawawalaItoSaPalengkeList"),
      [
        { text: "Kanselahin", style: "cancel" },
        { text: "Tanggalin", style: "destructive", onPress: () => onRemove(item) },
      ],
      { cancelable: true },
    );

  return (
    <View style={styles.list}>
      {items.map((item) =>
        editingId === item.id ? (
          <ItemForm
            key={item.id}
            kind="grocery"
            initial={{ name: item.name, qty: item.qty, unit: item.unit }}
            submitLabel="I-save"
            saving={savingId === item.id}
            onSubmit={(values) => onEdit(item, values, () => setEditingId(null))}
            onCancel={() => setEditingId(null)}
          />
        ) : (
          <View key={item.id} style={styles.row}>
            <Pressable
              hitSlop={11}
              onPress={() => onToggle(item)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.bought }}
              accessibilityLabel={item.name}
              style={[styles.checkbox, item.bought && styles.checkboxChecked]}
            >
              {item.bought && <Ionicons name="checkmark" size={14} color={colors.cardCream} />}
            </Pressable>

            <Pressable
              accessibilityRole={item.bought || !canEdit ? undefined : "button"}
              style={styles.itemInfo}
              disabled={item.bought || !canEdit}
              onPress={() => setEditingId(item.id)}
              accessibilityHint={item.bought || !canEdit ? undefined : t("pantry.ayusinAngItem")}
            >
              <Text style={[styles.itemName, item.bought && styles.itemNameBought]}>
                {item.name}
              </Text>
              <Text style={styles.itemQty}>
                {item.qty} {item.unit}
              </Text>
            </Pressable>

            {item.bought ? (
              <CostField
                key={item.actualCost ?? "none"}
                item={item}
                onCost={(cost) => onCost(item, cost)}
              />
            ) : canEdit ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => confirmRemove(item)}
                hitSlop={8}
                accessibilityLabel={t("pantry.tanggalinAng2", { name: item.name })}
                style={styles.iconButton}
              >
                <Ionicons name="trash-outline" size={18} color={colors.mutedInk} />
              </Pressable>
            ) : null}
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
  },
  emptyCard: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.cardCream,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    color: colors.mutedInk,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardCream,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: colors.pineTeal,
    borderColor: colors.pineTeal,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
  },
  itemNameBought: {
    color: colors.mutedInk,
    textDecorationLine: "line-through",
  },
  itemQty: {
    marginTop: 1,
    fontSize: 13,
    color: colors.mutedInk,
  },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  // The price field with its message under it, pushed to the row's right end.
  costBlock: {
    alignItems: "flex-end",
    gap: 4,
    flexShrink: 1,
  },
  costInputError: {
    color: colors.terracottaInk,
  },
  costError: {
    maxWidth: 170,
    fontSize: 12,
    lineHeight: 16,
    color: colors.terracottaInk,
    textAlign: "right",
  },
  costField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  costPeso: {
    fontSize: 13,
    color: colors.mutedInk,
  },
  costInput: {
    minWidth: 44,
    fontSize: 13,
    color: colors.ink,
    textAlign: "right",
  },
});
