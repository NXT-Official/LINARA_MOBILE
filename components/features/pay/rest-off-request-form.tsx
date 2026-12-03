import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { colors, radii, type } from "@/lib/theme";
import { formatHoursMinutes } from "@/lib/format";
import { leaveDatesLabel, requestsToList } from "@/lib/leave";
import { DateTimeField } from "@/components/ui/date-time-field";
import { PrimaryButton } from "@/components/ui/primary-button";
import type { RestOffRequest, RestOffStatus } from "@/services/api/rest-off";

import { PayField } from "./pay-field";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";
import type { MessageKey } from "@/lib/i18n/instance";

const STATUS_LABEL: Record<RestOffStatus, MessageKey> = {
  pending: "request.pending",
  approved: "request.approved",
  declined: "request.declined",
  cancelled: "request.cancelled",
};

const STATUS_COLOR: Record<RestOffStatus, string> = {
  pending: colors.apricotDeep,
  approved: colors.headerGreen,
  declined: colors.mutedInk,
  cancelled: colors.mutedInk,
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** What she has typed so far. Lives in the Time off card, so closing the sheet keeps it. */
export function useRestOffDraft() {
  const [restDate, setRestDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [note, setNote] = useState("");
  const reset = () => {
    setRestDate("");
    setStartTime("");
    setEndTime("");
    setNote("");
  };
  return {
    restDate,
    setRestDate,
    startTime,
    setStartTime,
    endTime,
    setEndTime,
    note,
    setNote,
    reset,
  };
}
export type RestOffDraft = ReturnType<typeof useRestOffDraft>;

/**
 * Rest-off request form -- how accrued rest owed actually gets taken. It is
 * the body of the Day off sheet on the Time off card. After-hours work is
 * balanced by time off in lieu, not paid as overtime (decision 2026-08-16),
 * so this is the redemption half of the Rest Owed counter: pick a date and a
 * range, the manager approves, and the minutes come off the balance. Her
 * recent requests are listed first, a waiting one with its cancel button.
 *
 * Validation here is advisory only -- `request_rest_off` re-checks the balance
 * server-side and is the real authority, since minutes can be spent by an
 * approval between this screen loading and the request landing.
 */
export function RestOffRequestForm({
  balanceMinutes,
  requests,
  onSubmit,
  submitting,
  onCancel,
  cancellingId,
  /** The household's civil date from Postgres, "YYYY-MM-DD". Optional so the
   *  form still works while it loads -- absent, the past-date hint is simply
   *  not shown and the server remains the authority either way. */
  householdToday,
  draft,
  onClose,
}: {
  balanceMinutes: number;
  requests: RestOffRequest[];
  onSubmit: (restDate: string, startTime: string, endTime: string, note?: string) => void;
  submitting: boolean;
  onCancel?: (requestId: string) => void;
  cancellingId?: string | null;
  householdToday?: string;
  draft: RestOffDraft;
  /** Close the sheet (after a send, or "Never mind"). */
  onClose: () => void;
}) {
  const t = useT();
  const { restDate, startTime, endTime, note } = draft;

  const validShape =
    DATE_RE.test(restDate.trim()) && TIME_RE.test(startTime.trim()) && TIME_RE.test(endTime.trim());

  const minutesAsked = validShape
    ? (() => {
        const [sh, sm] = startTime.trim().split(":").map(Number);
        const [eh, em] = endTime.trim().split(":").map(Number);
        return eh * 60 + em - (sh * 60 + sm);
      })()
    : 0;

  const pendingMinutes = requests
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + r.minutes, 0);
  const uncommitted = balanceMinutes - pendingMinutes;

  // Advisory only, like the balance check above it: the authority is
  // `request_rest_off`, which compares against household_today() on the
  // Postgres clock (../LINARA/supabase/add-rest-off-validation.sql). Comparing
  // ISO date strings is safe -- both are YYYY-MM-DD in the household's zone, so
  // this never parses a Date and never touches the device's timezone, which is
  // the mistake C38 was about.
  const isPastDate = Boolean(
    householdToday && DATE_RE.test(restDate.trim()) && restDate.trim() < householdToday,
  );

  // Overlap is deliberately NOT checked here. It would need every existing
  // window for that date, and a stale client list refusing a legitimate request
  // is worse than the server refusing an illegitimate one with a clear message.
  const canSubmit =
    validShape && minutesAsked > 0 && minutesAsked <= uncommitted && !isPastDate && !submitting;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit(restDate.trim(), startTime.trim(), endTime.trim(), note.trim() || undefined);
    draft.reset();
    onClose();
  };

  const recent = requestsToList(requests);

  return (
    <View style={styles.body}>
      <Text style={styles.hint}>
        {t("pay.restOffAvailable", {
          time: formatHoursMinutes(uncommitted),
          waiting:
            pendingMinutes > 0
              ? t("pay.restOffWaiting", { time: formatHoursMinutes(pendingMinutes) })
              : "",
        })}
      </Text>
      {recent.length > 0 && (
        <View style={styles.list}>
          {recent.map((r) => (
            <View key={r.id} style={styles.row}>
              <View style={styles.rowLeft}>
                <Text style={styles.rowTitle}>
                  {leaveDatesLabel(r.restDate, r.restDate)} · {formatHoursMinutes(r.minutes)}
                </Text>
                {r.declineReason ? (
                  <Text style={styles.rowMeta}>{r.declineReason}</Text>
                ) : r.note ? (
                  <Text style={styles.rowMeta}>{r.note}</Text>
                ) : null}
              </View>
              {/* Cancel is offered on PENDING rows only. An approved request has
                  already debited the balance and a day may have been arranged
                  around it -- that is a conversation with the manager, not a
                  button, and the RPC refuses it anyway. */}
              {r.status === "pending" && onCancel ? (
                <Pressable
                  onPress={() => onCancel(r.id)}
                  disabled={cancellingId === r.id}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("pay.kanselahinAngRequestParaSa", { restDate: r.restDate })}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>
                    {cancellingId === r.id ? "…" : t("pay.kanselahin")}
                  </Text>
                </Pressable>
              ) : (
                <Text style={[styles.status, { color: STATUS_COLOR[r.status] }]}>
                  {t(STATUS_LABEL[r.status])}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}

      {uncommitted > 0 ? (
        <>
          {isPastDate ? (
            <Text style={styles.warning}>
              {t("pay.datePassed", {
                today: householdToday ? t("pay.datePassedToday", { date: householdToday }) : "",
              })}
            </Text>
          ) : null}

          {/* Native pickers rather than typed text (E3b). The values are still
              YYYY-MM-DD / HH:MM strings, so everything downstream is unchanged --
              see lib/datetime-fields.ts, which converts without ever passing
              through UTC. */}
          <DateTimeField
            label={t("pay.petsa")}
            mode="date"
            value={restDate}
            onChange={draft.setRestDate}
            placeholder={t("pay.pumiliNgPetsa")}
            // The server refuses a past date against household_today() anyway; this
            // stops the picker offering one in the first place. Falls back to
            // unrestricted while the household date is still loading rather than
            // guessing from the device clock.
            minimumIsoDate={householdToday}
          />
          <DateTimeField
            label={t("pay.simula")}
            mode="time"
            value={startTime}
            onChange={draft.setStartTime}
            placeholder={t("pay.anongOrasMagsisimula")}
          />
          <DateTimeField
            label={t("pay.katapusan")}
            mode="time"
            value={endTime}
            onChange={draft.setEndTime}
            placeholder={t("pay.anongOrasMatatapos")}
          />
          <PayField
            label={t("pay.dahilanKungMeron")}
            value={note}
            onChangeText={draft.setNote}
            placeholder={t("pay.doktor")}
          />

          {validShape && minutesAsked > 0 && (
            <Text style={styles.preview}>
              {formatHoursMinutes(minutesAsked)}
              {minutesAsked > uncommitted ? t("pay.sobraSaNatitiraMongOras") : ""}
            </Text>
          )}
        </>
      ) : (
        <Text style={styles.hint}>{t("leaveBlock.noRestOwed")}</Text>
      )}

      <View style={styles.buttons}>
        <PrimaryButton
          label={t("pay.huwagNaLang")}
          variant="secondary"
          size="compact"
          testID="timeoff-dayoff-cancel"
          disabled={submitting}
          onPress={onClose}
        />
        {uncommitted > 0 ? (
          <PrimaryButton
            label={submitting ? t("pay.sinesend") : t("pay.ipadalaSaManager")}
            size="compact"
            testID="timeoff-dayoff-submit"
            onPress={handleSubmit}
            disabled={!canSubmit}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10 },
  hint: { ...type.small, color: colors.mutedInk },
  preview: { ...type.item, color: colors.ink },
  list: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.neutralTint,
    paddingTop: 10,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  rowLeft: { flexShrink: 1 },
  rowTitle: { ...type.item, color: colors.ink },
  rowMeta: { ...type.small, color: colors.mutedInk },
  status: { ...type.item },
  warning: { ...type.item, color: colors.apricotDeep },
  cancelButton: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.mutedInk,
  },
  cancelText: { ...type.chip, color: colors.mutedInk },
  buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 },
});
