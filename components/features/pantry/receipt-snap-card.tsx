import { Image, StyleSheet, View } from "react-native";

import { colors, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { HelpTip } from "@/components/ui/help-tip";
import { PrimaryButton } from "@/components/ui/primary-button";
import type { GroceryReceipt } from "@/services/api/grocery";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";
import { intlLocale } from "@/lib/i18n/instance";

const when = (iso: string) =>
  new Date(iso).toLocaleString(intlLocale(), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * A receipt after buying, any time (client feedback, 2026-10-02: receipt
 * attachment didn't work, because the only button was inside a Palengke Run
 * task that usually didn't exist). Saved to grocery_receipts with no run; the
 * manager sees it in the web's grocery History, under "Bought outside a run".
 * A run's receipt is taken on its run card, so with a run open this says so.
 */
export function ReceiptSnapCard({
  latest,
  saving,
  error,
  runOpen,
  onSnap,
}: {
  latest: GroceryReceipt | null;
  /** A run is open: its receipt belongs on its run card, not here. */
  runOpen?: boolean;
  saving: boolean;
  error: string | null;
  onSnap: () => void;
}) {
  const t = useT();
  return (
    <Card style={styles.card} testID="pantry-receipt-card">
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t("pantry.resibo")}</Text>
        <HelpTip
          kind="question"
          label={t("pantry.tipLabel", { title: t("pantry.resibo") })}
          title={t("pantry.resibo")}
          body={runOpen ? t("pantry.paraSaRunKunanSa") : t("pantry.pagkataposMamiliKunanNgLarawan")}
        />
      </View>
      {latest && (
        <View style={styles.latest}>
          <Image
            source={{ uri: latest.url }}
            style={styles.thumb}
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.latestText}>
            {t("pantry.latestReceipt", { when: when(latest.createdAt) })}
          </Text>
        </View>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton
        label={latest ? t("pantry.kunanAngBagongResibo") : t("pantry.kunanNgResibo")}
        variant="secondary"
        loading={saving}
        onPress={onSnap}
        size="compact"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { ...type.cardTitle, color: colors.ink },
  latest: { flexDirection: "row", alignItems: "center", gap: 10 },
  thumb: { width: 48, height: 48, borderRadius: 10, backgroundColor: colors.sand },
  latestText: { ...type.body, flex: 1, color: colors.ink },
  error: { ...type.small, color: colors.terracottaInk },
});
