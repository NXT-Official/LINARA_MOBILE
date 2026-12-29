import { StyleSheet, View } from "react-native";

import { SHIFT_SECTION_ENABLED } from "@/lib/shift-section";
import { colors, type } from "@/lib/theme";
import { formatClockTime } from "@/lib/format";
import { utosAnswers } from "@/lib/utos";
import type { QuickUtoItem } from "@/services/api/quick-utos";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";

/**
 * A single Quick Utos banner (roadmap Story 7, step 5). Sige (seen) tells
 * the manager she saw it and keeps it here with Tapos na (done), which takes
 * it off (QA F-LM-004). An emergency is an apricot "Emergency" chip and a
 * full border, not a coloured stripe down one side.
 */
export function UtosChip({
  utos,
  onAck,
  acking,
}: {
  utos: QuickUtoItem;
  onAck: (id: string, ack: "seen" | "done") => void;
  acking: boolean;
}) {
  const t = useT();
  return (
    <Card testID={`utos-${utos.id}`} style={[styles.card, utos.emergency && styles.cardEmergency]}>
      <View style={styles.header}>
        <Text style={[type.cardTitle, styles.content]}>{utos.content}</Text>
        {utos.emergency ? <Chip variant="apricot" label={t("today.emergency")} /> : null}
      </View>
      <Text style={[type.small, styles.meta]}>
        {t("today.utosMeta", { time: formatClockTime(utos.createdAt), name: utos.senderName })}
        {SHIFT_SECTION_ENABLED && utos.afterHours ? t("today.lampasSaOras") : ""}
      </Text>

      {/* "Waiting for her next shift" means nothing while shifts are hidden: she can answer. */}
      {SHIFT_SECTION_ENABLED && utos.waiting ? (
        <Text style={[type.small, styles.waiting]}>
          {t("today.naghihintayMakikitaMoToPagbalik")}
        </Text>
      ) : (
        <View style={styles.actions}>
          {utosAnswers(utos.ackState).includes("seen") ? (
            <PrimaryButton
              testID="utos-seen"
              label={t("today.sige")}
              variant="secondary"
              size="compact"
              disabled={acking}
              onPress={() => onAck(utos.id, "seen")}
            />
          ) : (
            <Text style={[type.small, styles.seen]}>{t("today.nakitaMoNaPindutinKapag")}</Text>
          )}
          <PrimaryButton
            testID="utos-done"
            label={t("today.taposNa")}
            size="compact"
            disabled={acking}
            onPress={() => onAck(utos.id, "done")}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6 },
  cardEmergency: { borderWidth: 1.5, borderColor: colors.statusLate },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  content: { flex: 1, color: colors.ink },
  meta: { color: colors.mutedInk },
  seen: { flex: 1, alignSelf: "center", color: colors.mutedInk },
  waiting: { color: colors.mutedInk, fontStyle: "italic" },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
});
