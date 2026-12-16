import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { colors, radii, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { HelpTip } from "@/components/ui/help-tip";
import { PrimaryButton } from "@/components/ui/primary-button";
import { normalizeMobileNumber } from "@/lib/mobile-number";
import { payAccountLine } from "@/lib/pay-account";
import {
  getMyPayoutAccount,
  saveMyPayoutAccount,
  type PayoutMethod,
} from "@/services/api/payout-account";
import { Text } from "@/components/ui/text";
import { useBackToClose } from "@/hooks/use-back-to-close";
import { useT } from "@/lib/i18n/locale-context";
import { payoutSaveErrorMessage } from "@/lib/request-error";

import { PayField } from "./pay-field";
import { WALLET_BRAND } from "./wallet-brand";

const WALLET: Record<PayoutMethod, string> = {
  PH_GCASH: WALLET_BRAND.PH_GCASH.name,
  PH_PAYMAYA: WALLET_BRAND.PH_PAYMAYA.name,
};

/**
 * The PAY card (member reference, page 10): her GCash or Maya, and her QR if
 * she likes. Her manager pays it from their own GCash / Maya and she confirms
 * it arrived under "Natanggap mo ba?"; Linara moves no money (../LINARA
 * KNOWN_GAPS O35). Only she can change it, so nobody else can redirect her pay.
 */
export function PayoutAccountCard({ defaultName }: { defaultName: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const accountQuery = useQuery({ queryKey: ["my-payout-account"], queryFn: getMyPayoutAccount });
  const account = accountQuery.data ?? null;

  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<PayoutMethod>("PH_GCASH");
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [qrUri, setQrUri] = useState<string | null>(null);
  const [removeQr, setRemoveQr] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startEditing = () => {
    setMethod(account?.method ?? "PH_GCASH");
    setName(account?.accountName ?? defaultName);
    setNumber(account?.accountNumber ?? "");
    setQrUri(null);
    setRemoveQr(false);
    setError(null);
    setEditing(true);
  };

  const save = useMutation({
    mutationFn: () =>
      saveMyPayoutAccount({
        method,
        accountName: name,
        accountNumber: number,
        qrLocalUri: qrUri ?? undefined,
        removeQr,
        currentQrPath: account?.qrPath ?? null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-payout-account"] });
      setEditing(false);
    },
    // The database's own words are English ("Pay and HR features are
    // temporarily disabled..."): a known one is shown in her language, the raw
    // text never (QA 2026-12-02 F-01).
    onError: (err: Error) => setError(payoutSaveErrorMessage(err.message)),
  });

  // Not while the save is out: its result (a refusal) would land on a form she closed.
  useBackToClose(editing, () => setEditing(false), save.isPending);

  const pickQr = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    if (!result.canceled && result.assets[0]) {
      setQrUri(result.assets[0].uri);
      setRemoveQr(false);
    }
  };

  const numberOk = normalizeMobileNumber(number) !== null;
  const canSave = numberOk && name.trim().length > 0;
  const shownQr = qrUri ?? (removeQr ? null : (account?.qrUrl ?? null));

  const cardHeader = (
    <View style={styles.header}>
      <Text style={styles.label} accessibilityRole="header" testID="payout-title">
        {t("pay.saanIpapadalaAngSahodKo").toUpperCase()}
      </Text>
      <HelpTip
        kind="info"
        label={t("pay.learnMore")}
        infoLabel={t("pay.learnMore")}
        body={t("pay.ditoIpapadalaNgEmployerMo")}
      />
    </View>
  );

  if (!editing) {
    const brand = account ? WALLET_BRAND[account.method] : null;
    return (
      <Card testID="payout-card" style={styles.card}>
        {cardHeader}
        {account && brand ? (
          <>
            <View style={styles.accountRow}>
              <View
                style={[styles.logo, { backgroundColor: brand.color }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Text style={styles.logoMark}>{brand.mark}</Text>
              </View>
              <View style={styles.accountText}>
                <Text style={styles.walletName}>{brand.name}</Text>
                <Text style={styles.accountLine} testID="payout-account-line">
                  {payAccountLine(account.accountNumber, account.accountName)}
                </Text>
              </View>
              {/* The wrapper is the drawing's "pay-account-edit"; the button inside keeps
                  the older "payout-edit" the Maestro flows tap. Same bounds, one target. */}
              <View collapsable={false} testID="pay-account-edit" style={styles.editWrap}>
                <PrimaryButton
                  label={t("pay.edit")}
                  testID="payout-edit"
                  variant="secondary"
                  size="pill"
                  onPress={startEditing}
                />
              </View>
            </View>
            {account.qrUrl && (
              <Image
                source={{ uri: account.qrUrl }}
                style={styles.qr}
                resizeMode="contain"
                accessibilityLabel={t("pay.qrNgMo", { v1: WALLET[account.method] })}
              />
            )}
          </>
        ) : (
          <>
            <Text style={styles.hint}>{t("pay.ilagayAngGcashOMaya2")}</Text>
            <PrimaryButton
              label={t("pay.ilagayAngGcashOMaya")}
              testID="payout-edit"
              size="compact"
              onPress={startEditing}
              loading={accountQuery.isLoading}
            />
          </>
        )}
      </Card>
    );
  }

  return (
    <Card testID="payout-form" style={styles.card}>
      {cardHeader}
      <View style={styles.chips} accessibilityRole="radiogroup">
        {(["PH_GCASH", "PH_PAYMAYA"] as const).map((m) => (
          <Pressable
            hitSlop={4}
            key={m}
            onPress={() => setMethod(m)}
            accessibilityRole="radio"
            accessibilityLabel={WALLET[m]}
            accessibilityState={{ selected: method === m, checked: method === m }}
            style={[styles.chip, method === m && styles.chipSelected]}
          >
            <Text style={[styles.chipText, method === m && styles.chipTextSelected]}>
              {WALLET[m]}
            </Text>
          </Pressable>
        ))}
      </View>
      <PayField
        label={t("pay.walletNumber", { wallet: WALLET[method] })}
        testID="payout-number"
        value={number}
        onChangeText={setNumber}
        keyboardType="phone-pad"
        placeholder={t("pay.09171234567")}
        error={number.length > 0 && !numberOk ? t("pay.11DigitsNagsisimulaSa09") : null}
      />
      <PayField
        label={t("pay.pangalanSaAccount")}
        testID="payout-name"
        value={name}
        onChangeText={setName}
        placeholder={t("pay.gayaNgNakalagaySaGcash")}
      />
      <Text style={styles.hint}>{t("pay.sameAsWallet", { wallet: WALLET[method] })}</Text>

      {shownQr ? (
        <View style={styles.qrRow}>
          <Image
            source={{ uri: shownQr }}
            style={styles.qr}
            resizeMode="contain"
            accessibilityLabel={t("pay.qrCode")}
          />
          <View style={styles.qrActions}>
            <Pressable
              onPress={pickQr}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.linkTarget}
            >
              <Text style={styles.link}>{t("pay.ibangQr")}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setQrUri(null);
                setRemoveQr(true);
              }}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.linkTarget}
            >
              <Text style={styles.link}>{t("pay.alisin")}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={pickQr}
          accessibilityRole="button"
          style={[styles.addQr, styles.linkTarget]}
        >
          <Text style={styles.link}>{t("pay.addQr", { wallet: WALLET[method] })}</Text>
        </Pressable>
      )}

      {error && (
        <Text style={styles.error} testID="payout-error">
          {error}
        </Text>
      )}
      <View style={styles.buttons}>
        <PrimaryButton
          label={t("pay.huwagNa")}
          variant="secondary"
          size="compact"
          testID="payout-cancel"
          disabled={save.isPending}
          onPress={() => setEditing(false)}
        />
        <PrimaryButton
          testID="payout-save"
          label={t("pay.iSave")}
          size="compact"
          // A second tap while the first save is out must not send another.
          onPress={() => {
            if (!save.isPending) save.mutate();
          }}
          disabled={!canSave}
          loading={save.isPending}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 12,
    rowGap: 2,
  },
  label: { ...type.cardLabel, color: colors.mutedInk, flexShrink: 1 },
  hint: { ...type.small, color: colors.mutedInk },
  // Logo tile, words, Edit. The words column may shrink and wrap; the tile and
  // the button never do, so nothing can sit on top of anything else.
  accountRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  logoMark: { ...type.cardTitle, color: colors.cardCream },
  accountText: { flex: 1, flexShrink: 1, minWidth: 0 },
  walletName: { ...type.item, color: colors.ink },
  accountLine: { ...type.small, color: colors.mutedInk },
  editWrap: { flexShrink: 0, alignSelf: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.neutralTint,
    backgroundColor: colors.sand,
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: colors.headerGreen, borderColor: colors.headerGreen },
  chipText: { ...type.item, color: colors.ink },
  chipTextSelected: { color: colors.cardCream },
  qrRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  qr: {
    width: 120,
    height: 120,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.neutralTint,
    backgroundColor: colors.cardCream,
  },
  qrActions: { gap: 4 },
  addQr: { alignSelf: "flex-start" },
  linkTarget: { minHeight: 44, justifyContent: "center" },
  link: { ...type.button, color: colors.headerGreen },
  error: { ...type.small, color: colors.apricotDeep },
  buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 },
});
