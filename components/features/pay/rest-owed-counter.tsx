import { StyleSheet, View } from "react-native";

import { colors, type } from "@/lib/theme";
import { formatHoursMinutes } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { HelpTip } from "@/components/ui/help-tip";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";

/**
 * Rest Owed Counter (roadmap Story 11 step 3 / plan.md 3.2): a live total of
 * time-off-in-lieu accrued from off-shift work, in hours/minutes -- not
 * pesos. Architecture.md Section 5.2 pays premium-pay entries in cash at a
 * multiplier of the helper's "hourly rate equivalent," but no divisor for
 * that equivalent is specified anywhere in plan.md/architecture.md, so this
 * counter deliberately stays a time balance rather than inventing one.
 *
 * The title has a "?" and no description line (member reference, page 8).
 */
export function RestOwedCounter({ minutes }: { minutes: number }) {
  const t = useT();
  const title = t("pay.restOwedMo");
  return (
    <Card>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <HelpTip
          kind="question"
          testID="rest-owed-tip"
          label={t("shell.tipLabel", { title })}
          body={t("pay.pahingangNaiponMulaSaTrabaho")}
        />
      </View>
      <Text style={styles.value}>{formatHoursMinutes(minutes)}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  title: { ...type.cardTitle, color: colors.ink },
  value: { ...type.screenTitle, color: colors.ink, marginTop: 4 },
});
