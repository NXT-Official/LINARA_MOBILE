import { useRef, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { HR_SECTION_ENABLED } from "@/lib/hr-section";
import { useT } from "@/lib/i18n/locale-context";
import { cleanNoticeText, noticeHasReason } from "@/lib/notice-reason";
import { RequestTimeoutError } from "@/lib/request-timeout";
import { SHIFT_SECTION_ENABLED } from "@/lib/shift-section";
import { colors, fonts } from "@/lib/theme";
import { flagDiscrepancy } from "@/services/api/handshake";
import { KEYBOARD_BEHAVIOR, useKeyboardOffset } from "@/components/ui/keyboard-screen";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text, TextInput } from "@/components/ui/text";

const FLAG_CATEGORIES = [
  { value: "wage", label: "flag.wage" },
  { value: "shift", label: "flag.shift" },
  { value: "restDay", label: "flag.restDay" },
  { value: "station", label: "flag.station" },
] as const;

/**
 * Discrepancy flagging (roadmap Story 6, step 3 / plan.md 3.1 step 3).
 * Freezes onboarding by writing to public.invite_flags via flagDiscrepancy
 * -- the helper is not blocked from returning to review-terms afterward,
 * but the manager sees the dispute on the web dashboard's <NeedsYou />
 * panel before the seat can be claimed in good faith.
 */
export default function FlagTermsScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const t = useT();
  const keyboardOffset = useKeyboardOffset();
  // Nothing is chosen until she chooses: a preselected option would let an
  // untouched form send a notice (the same rule as My Record's notice form).
  const [field, setField] = useState<(typeof FLAG_CATEGORIES)[number]["value"] | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Set the moment Send is accepted, before React re-renders the button as
  // busy, so a fast double tap cannot send twice.
  const sendingRef = useRef(false);
  const canSend = noticeHasReason(field, note);

  const submitFlag = async () => {
    if (sendingRef.current) return;
    // The button is disabled without a reason; the handler refuses too.
    if (!canSend) return;
    sendingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      await flagDiscrepancy(code, field ?? "other", cleanNoticeText(note));
      router.replace({ pathname: "/(auth)/review-terms", params: { code, flagged: "1" } });
    } catch (err) {
      setError(
        err instanceof Error && !(err instanceof RequestTimeoutError)
          ? err.message
          : t("flag.failed"),
      );
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={KEYBOARD_BEHAVIOR}
      keyboardVerticalOffset={keyboardOffset}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>{t("flag.eyebrow")}</Text>
        <Text style={styles.title}>{t("flag.title")}</Text>
        <Text style={styles.subtitle}>{t("flag.subtitle")}</Text>

        <Text style={styles.label}>{t("flag.which")}</Text>
        <View style={styles.categoryRow} accessibilityRole="radiogroup">
          {FLAG_CATEGORIES.filter(
            (c) =>
              (HR_SECTION_ENABLED || (c.value !== "wage" && c.value !== "restDay")) &&
              (SHIFT_SECTION_ENABLED || c.value !== "shift"),
          ).map((category) => {
            const selected = category.value === field;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                key={category.value}
                onPress={() => setField(category.value)}
                style={[styles.categoryChip, selected && styles.categoryChipSelected]}
              >
                <Text
                  style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}
                >
                  {t(category.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.noteField}>
          <Text style={styles.label}>{t("flag.note")}</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t("flag.notePlaceholder")}
            placeholderTextColor={colors.mutedInk}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={styles.noteInput}
          />
        </View>

        {canSend ? null : <Text style={styles.hintText}>{t("record.flagNeedsReason")}</Text>}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.actions}>
          <PrimaryButton
            label={t("flag.cancel")}
            variant="secondary"
            style={styles.actionButton}
            onPress={() => router.back()}
          />
          <PrimaryButton
            label={t("common.sendToManager")}
            style={styles.actionButton}
            loading={loading}
            disabled={!canSend}
            onPress={submitFlag}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.sand,
  },
  content: {
    padding: 24,
    gap: 14,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.terracottaInk,
  },
  title: {
    fontSize: 22,
    fontFamily: fonts.displayBold,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.mutedInk,
  },
  label: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.ink,
  },
  categoryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardCream,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryChipSelected: {
    backgroundColor: colors.pineTeal,
    borderColor: colors.pineTeal,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  categoryChipTextSelected: {
    color: colors.cardCream,
  },
  noteField: {
    gap: 6,
  },
  noteInput: {
    minHeight: 100,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardCream,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.ink,
  },
  hintText: {
    fontSize: 13,
    color: colors.mutedInk,
  },
  errorText: {
    fontSize: 13,
    color: colors.terracottaInk,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
  },
});
