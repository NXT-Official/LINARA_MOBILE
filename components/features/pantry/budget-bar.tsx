import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { colors, fonts, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { parseAmount } from "@/lib/money";
import { Text, TextInput } from "@/components/ui/text";
import { useBackToClose } from "@/hooks/use-back-to-close";
import { useT } from "@/lib/i18n/locale-context";

function fmtPeso(amount: number): string {
  return `₱${Math.round(amount).toLocaleString()}`;
}

/**
 * Spent-vs-allocated budget dial for the Palengke run (roadmap Story 8,
 * step 2 / plan.md 3.2). Mirrors the web reference's BudgetBar layout.
 * `onChangeBudget` is optional: `households.petty_cash_budget` is
 * manager-writable from the web dashboard only (see
 * hooks/use-palengke-budget.ts and services/api/household.ts) -- when this
 * prop isn't passed, the allocated figure renders as plain, non-tappable
 * text instead of opening an inline editor.
 */
export function BudgetBar({
  spent,
  budget,
  onChangeBudget,
  flat,
}: {
  spent: number;
  budget: number;
  onChangeBudget?: (n: number) => void;
  /** Inside a card that already has a title: no card and no label of its own. */
  flat?: boolean;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(budget));
  // Back puts the old budget back and closes the field, like leaving it untouched.
  useBackToClose(editing, () => {
    setDraft(String(budget));
    setEditing(false);
  });

  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
  const over = spent > budget;

  const commit = () => {
    const parsed = parseAmount(draft);
    if (parsed !== null) {
      onChangeBudget?.(parsed);
    } else {
      setDraft(String(budget));
    }
    setEditing(false);
  };

  return (
    <Wrap flat={flat}>
      {flat ? null : <Text style={styles.label}>{t("pantry.budgetTitle").toUpperCase()}</Text>}
      <View style={styles.headerRow}>
        <View style={styles.figureRow}>
          <Text style={styles.spent}>{fmtPeso(spent)}</Text>
          {editing ? (
            <TextInput
              autoFocus
              value={draft}
              onChangeText={setDraft}
              onBlur={commit}
              onSubmitEditing={commit}
              keyboardType="decimal-pad"
              style={styles.budgetInput}
            />
          ) : onChangeBudget ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("pantry.palitanAngBudget", { v1: fmtPeso(budget) })}
              hitSlop={14}
              onPress={() => setEditing(true)}
            >
              <Text style={styles.budget}>/ {fmtPeso(budget)}</Text>
            </Pressable>
          ) : (
            <Text style={styles.budget}>/ {fmtPeso(budget)}</Text>
          )}
        </View>
        <Text style={[styles.remaining, over && styles.remainingOver]}>
          {over
            ? t("pantry.sobraNg", { v1: fmtPeso(spent - budget) })
            : t("pantry.paAngNatitira", { v1: fmtPeso(budget - spent) })}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, over && styles.fillOver, { width: `${pct}%` }]} />
      </View>
    </Wrap>
  );
}

function Wrap({ flat, children }: { flat?: boolean; children: ReactNode }) {
  return flat ? <View>{children}</View> : <Card testID="pantry-budget-card">{children}</Card>;
}

const styles = StyleSheet.create({
  label: {
    ...type.cardLabel,
    color: colors.mutedInk,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  figureRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  spent: {
    fontSize: 22,
    fontFamily: fonts.displayBold,
    color: colors.ink,
  },
  budget: {
    fontSize: 13,
    color: colors.mutedInk,
  },
  budgetInput: {
    minWidth: 70,
    fontSize: 13,
    color: colors.ink,
    borderBottomWidth: 1,
    borderBottomColor: colors.pineTeal,
    paddingVertical: 2,
  },
  remaining: {
    ...type.item,
    color: colors.mutedInk,
  },
  remainingOver: {
    color: colors.apricotDeep,
  },
  track: {
    marginTop: 10,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.neutralTint,
    overflow: "hidden",
  },
  // Flat single-hue fills: header green on the neutral track, apricot when over.
  fill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.headerGreen,
  },
  fillOver: {
    backgroundColor: colors.apricot,
  },
});
