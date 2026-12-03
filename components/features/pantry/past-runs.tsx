import { StyleSheet, View } from "react-native";

import { colors, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { formatPeso } from "@/lib/format";
import type { GroceryRun } from "@/services/api/grocery";
import { Text } from "@/components/ui/text";
import { intlLocale } from "@/lib/i18n/instance";

const closedOn = (iso: string) =>
  new Date(iso).toLocaleDateString(intlLocale(), { month: "short", day: "numeric" });

/** Her last few closed runs: what each cost against the cash, and the change. */
export function PastRuns({ runs, spent }: { runs: GroceryRun[]; spent: Record<string, number> }) {
  if (runs.length === 0) return null;
  return (
    <Card testID="pantry-past-runs">
      {runs.map((r, index) => (
        <View key={r.id} style={[styles.row, index > 0 && styles.divider]}>
          <View style={styles.text}>
            <Text style={styles.title} numberOfLines={1}>
              {r.title}
            </Text>
            <Text style={styles.sub}>
              {[
                r.closedAt && closedOn(r.closedAt),
                r.changeReturned !== null && `sukli ${formatPeso(r.changeReturned)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
          <Text style={styles.amount}>
            {formatPeso(spent[r.id] ?? 0)}
            {r.cashGiven !== null ? ` / ${formatPeso(r.cashGiven)}` : ""}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.neutralTint,
  },
  text: {
    flex: 1,
  },
  title: {
    ...type.item,
    color: colors.ink,
  },
  sub: {
    ...type.small,
    color: colors.mutedInk,
  },
  amount: {
    ...type.item,
    color: colors.mutedInk,
  },
});
