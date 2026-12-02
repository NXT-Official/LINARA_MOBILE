import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { colors, fonts } from "@/lib/theme";
import { parseAmount } from "@/lib/money";
import { formatPeso } from "@/lib/format";
import { PrimaryButton } from "@/components/ui/primary-button";
import type { GroceryItemRow, GroceryRun } from "@/services/api/grocery";

import { BudgetBar } from "./budget-bar";
import { PalengkeChecklist } from "./palengke-checklist";
import { Text, TextInput } from "@/components/ui/text";
import { useBackToClose } from "@/hooks/use-back-to-close";
import { useT } from "@/lib/i18n/locale-context";
import { intlLocale } from "@/lib/i18n/instance";

export const runDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(intlLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

/**
 * A run she's shopping (approved, cash in hand): its list to tick and
 * price, what's spent against the cash, a receipt for it, and "Tapos na"
 * -- the change she hands back closes it. Whatever wasn't bought goes back
 * to Kailangan for the next run.
 */
export function RunCard({
  run,
  items,
  onToggle,
  onCost,
  onSnap,
  snapping,
  snapped,
  closing,
  onClose,
}: {
  run: GroceryRun;
  items: GroceryItemRow[];
  onToggle: (item: GroceryItemRow) => void;
  onCost: (item: GroceryItemRow, cost: number | null) => void;
  onSnap: () => void;
  snapping: boolean;
  /** A receipt was saved for this run while the tab was open. */
  snapped: boolean;
  closing: boolean;
  onClose: (change: number | null) => Promise<boolean>;
}) {
  const t = useT();
  const [finishing, setFinishing] = useState(false);
  // Not while the run is closing: the result must land on the form she is looking at.
  useBackToClose(finishing && !closing, () => setFinishing(false));
  const spent = items.reduce((s, g) => s + (g.bought ? (g.actualCost ?? 0) : 0), 0);
  const expected = run.cashGiven === null ? null : Math.max(0, run.cashGiven - spent);
  // What she typed. Until she types, the field follows the expected change,
  // so costs entered after it opened still count (KNOWN_GAPS.md O51).
  const [typed, setTyped] = useState<string | null>(null);
  const change = typed ?? (expected === null ? "" : String(Math.round(expected * 100) / 100));
  const [changeError, setChangeError] = useState<string | null>(null);
  const unbought = items.filter((g) => !g.bought).length;
  const bought = items.length - unbought;

  const finish = async () => {
    const typedChange = change.trim();
    const n = typedChange === "" ? null : parseAmount(typedChange);
    if (typedChange !== "" && n === null) {
      setChangeError(t("pantry.ilagayAngSukliBilangHalaga"));
      return;
    }
    if (n !== null && run.cashGiven !== null && n > run.cashGiven) {
      setChangeError(t("pantry.hindiPuwedengMasMalakiAng", { v1: formatPeso(run.cashGiven) }));
      return;
    }
    setChangeError(null);
    if (await onClose(n)) setFinishing(false);
  };

  return (
    <View style={styles.card}>
      <View>
        <Text style={styles.title}>{run.title}</Text>
        <Text style={styles.sub}>
          {[
            run.shopOn && runDay(run.shopOn),
            run.cashGiven !== null && `Pera: ${formatPeso(run.cashGiven)}`,
            t("pantry.saNabili", { bought, length: items.length }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        {run.note ? <Text style={styles.note}>{run.note}</Text> : null}
      </View>

      {run.cashGiven !== null && <BudgetBar spent={spent} budget={run.cashGiven} />}

      <PalengkeChecklist
        items={items}
        emptyText={t("pantry.walaPangLamanAngRun")}
        canEdit={false}
        savingId={null}
        onToggle={onToggle}
        onCost={onCost}
        onEdit={() => {}}
        onRemove={() => {}}
      />

      {finishing ? (
        <View style={styles.finish}>
          <Text style={styles.label}>{t("pantry.sukliNaIbinalik")}</Text>
          {expected !== null && (
            <Text style={styles.sub}>
              {t("pantry.changeMath", {
                given: formatPeso(run.cashGiven ?? 0),
                spent: formatPeso(spent),
                expected: formatPeso(expected),
              })}
            </Text>
          )}
          <View style={styles.changeRow}>
            <Text style={styles.peso}>{t("pantry.text")}</Text>
            <TextInput
              value={change}
              onChangeText={setTyped}
              // Typing replaces the suggested amount instead of adding to it.
              selectTextOnFocus
              keyboardType="decimal-pad"
              accessibilityLabel={t("pantry.sukliNaIbinalik")}
              style={styles.changeInput}
            />
          </View>
          {changeError ? <Text style={styles.error}>{changeError}</Text> : null}
          {unbought > 0 && (
            <Text style={styles.sub}>{t("pantry.returnUnbought", { count: unbought })}</Text>
          )}
          <PrimaryButton
            label={t("pantry.isaraAngRun")}
            onPress={() => void finish()}
            loading={closing}
          />
          <PrimaryButton
            label={t("pantry.hindiPa")}
            variant="secondary"
            onPress={() => setFinishing(false)}
            disabled={closing}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          <PrimaryButton
            label={snapped ? t("pantry.kunanUlitAngResibo") : t("pantry.kunanAngResibo")}
            variant="secondary"
            onPress={onSnap}
            loading={snapping}
            style={styles.action}
          />
          <PrimaryButton
            label={t("pantry.taposNa")}
            onPress={() => {
              setTyped(null);
              setChangeError(null);
              setFinishing(true);
            }}
            style={styles.action}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    borderRadius: 24,
    padding: 16,
    backgroundColor: colors.cardCream,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
  },
  sub: {
    marginTop: 2,
    fontSize: 13,
    color: colors.mutedInk,
  },
  note: {
    marginTop: 6,
    fontSize: 14,
    color: colors.ink,
  },
  finish: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.ink,
  },
  changeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  peso: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    color: colors.mutedInk,
  },
  changeInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.sand,
    paddingHorizontal: 12,
    fontSize: 18,
    color: colors.ink,
  },
  error: {
    fontSize: 13,
    color: colors.terracottaInk,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  action: {
    flex: 1,
  },
});
