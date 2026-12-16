import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { colors, type } from "@/lib/theme";
import { formatHoursMinutes } from "@/lib/format";
import { leaveDatesLabel } from "@/lib/leave";
import {
  nextUpcomingDecided,
  timeOffRow,
  type TimeOffChip,
  type TimeOffRowState,
} from "@/lib/time-off-row";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";
import type { MessageKey } from "@/lib/i18n/instance";
import type { Leave, LeaveKind, LeaveReason, SilBalance } from "@/services/api/leave";
import type { RestOffRequest } from "@/services/api/rest-off";

import { LeaveRequestForm, useLeaveDraft } from "./leave-request-form";
import { RestOffRequestForm, useRestOffDraft } from "./rest-off-request-form";

type Open = "dayOff" | "leave" | null;

const CHIP: Record<
  Exclude<TimeOffChip, null>,
  { variant: "apricot" | "green" | "rose"; label: MessageKey }
> = {
  waiting: { variant: "apricot", label: "request.pending" },
  approved: { variant: "green", label: "request.approved" },
  declined: { variant: "rose", label: "request.declined" },
  confirm: { variant: "apricot", label: "pay.chipConfirm" },
};

/**
 * The Time off card (member reference, page 10): two rows divided by a thin
 * line. "Day off" is taken from rest owed; "Leave" is paid leave (SIL), unpaid
 * or in kind. Each row says where she stands in one line and has a Request
 * button; pressing it opens the request form in a bottom sheet, where waiting
 * requests can be cancelled and leave her manager recorded can be confirmed.
 * What each row shows is decided by `timeOffRow` (lib/time-off-row.ts).
 */
export function TimeOffCard({
  householdToday,
  restOff,
  leave,
}: {
  householdToday: string | undefined;
  restOff: {
    balanceMinutes: number;
    requests: RestOffRequest[];
    submitting: boolean;
    onSubmit: (restDate: string, startTime: string, endTime: string, note?: string) => void;
    onCancel: (requestId: string) => void;
    cancellingId: string | null;
  };
  leave: {
    sil: SilBalance | undefined;
    restOwedMinutes: number;
    weeklyRestDay: number;
    requests: Leave[];
    submitting: boolean;
    error: string | null;
    onSubmit: (
      kind: LeaveKind,
      reason: LeaveReason,
      startDate: string,
      endDate: string,
      note?: string,
    ) => Promise<unknown>;
    onCancel: (id: string) => void;
    onAck: (id: string, ack: "confirmed" | "disputed") => void;
    busyId: string | null;
  };
}) {
  const t = useT();
  const [open, setOpen] = useState<Open>(null);
  const restOffDraft = useRestOffDraft();
  const leaveDraft = useLeaveDraft();
  const close = () => setOpen(null);

  const waitingRestOff = restOff.requests.filter((r) => r.status === "pending");
  const pendingMinutes = waitingRestOff.reduce((sum, r) => sum + r.minutes, 0);
  const askableMinutes = Math.max(0, restOff.balanceMinutes - pendingMinutes);
  const decidedRestOff = nextUpcomingDecided(
    restOff.requests.map((r) => ({ ...r, endDate: r.restDate })),
    householdToday,
  );

  const dayOffRow = timeOffRow({
    kind: "dayOff",
    restOwedHours: askableMinutes / 60,
    pending: waitingRestOff.length,
    today: householdToday,
    decided: decidedRestOff
      ? {
          status: decidedRestOff.status === "approved" ? "approved" : "declined",
          dates: leaveDatesLabel(decidedRestOff.restDate, decidedRestOff.restDate),
        }
      : null,
  });

  const decidedLeave = nextUpcomingDecided(
    leave.requests.filter((l) => l.helperAck !== "pending"),
    householdToday,
  );
  const leaveRow = timeOffRow({
    kind: "leave",
    pending: leave.requests.filter((l) => l.status === "pending").length,
    toConfirm: leave.requests.filter((l) => l.helperAck === "pending").length,
    eligibleFrom: leave.sil?.eligibleFrom,
    silYearEnd: leave.sil?.yearEnd,
    silDays: leave.sil?.days,
    today: householdToday,
    decided: decidedLeave
      ? {
          status: decidedLeave.status === "approved" ? "approved" : "declined",
          dates: leaveDatesLabel(decidedLeave.startDate, decidedLeave.endDate),
        }
      : null,
  });

  return (
    <Card testID="timeoff-card">
      <TimeOffRow
        title={t("pay.mgaDayOff")}
        state={dayOffRow}
        buttonTestID="timeoff-dayoff-request"
        onPress={() => setOpen("dayOff")}
      />
      <View style={styles.divider} />
      <TimeOffRow
        title={t("pay.mgaLeave")}
        state={leaveRow}
        buttonTestID="timeoff-leave-request"
        onPress={() => setOpen("leave")}
      />

      <BottomSheet
        visible={open === "dayOff"}
        onClose={close}
        title={t("pay.humilingNgDayOff")}
        testID="timeoff-dayoff-sheet"
      >
        <RestOffRequestForm
          balanceMinutes={restOff.balanceMinutes}
          requests={restOff.requests}
          submitting={restOff.submitting}
          onSubmit={restOff.onSubmit}
          onCancel={restOff.onCancel}
          cancellingId={restOff.cancellingId}
          householdToday={householdToday}
          draft={restOffDraft}
          onClose={close}
        />
      </BottomSheet>
      <BottomSheet
        visible={open === "leave"}
        onClose={close}
        title={t("pay.humilingNgLeave")}
        testID="timeoff-leave-sheet"
      >
        <LeaveRequestForm
          sil={leave.sil}
          restOwedMinutes={leave.restOwedMinutes}
          weeklyRestDay={leave.weeklyRestDay}
          leave={leave.requests}
          householdToday={householdToday}
          submitting={leave.submitting}
          error={leave.error}
          onSubmit={leave.onSubmit}
          onCancel={leave.onCancel}
          onAck={leave.onAck}
          busyId={leave.busyId}
          draft={leaveDraft}
          onClose={close}
        />
      </BottomSheet>
    </Card>
  );
}

/** "Day off", its status line and chip, and the Request pill on the right. */
function TimeOffRow({
  title,
  state,
  buttonTestID,
  onPress,
}: {
  title: string;
  state: TimeOffRowState;
  buttonTestID: string;
  onPress: () => void;
}) {
  const t = useT();
  const vars: Record<string, string | number> = { ...state.statusParams };
  if (typeof state.statusParams.minutes === "number") {
    vars.time = formatHoursMinutes(state.statusParams.minutes);
  }
  if (typeof state.statusParams.date === "string") {
    vars.date = leaveDatesLabel(state.statusParams.date, state.statusParams.date);
  }
  const status = t(state.statusKey, vars);
  const chip = state.chip ? CHIP[state.chip] : null;
  const pending = state.button === "pending";

  const text = (
    <View style={styles.text}>
      <View style={styles.titleLine}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {chip ? <Chip label={t(chip.label)} variant={chip.variant} small /> : null}
      </View>
      <Text style={styles.status}>{status}</Text>
    </View>
  );

  return (
    <View style={styles.row}>
      {/* A waiting row opens its sheet from anywhere on it (cancel lives there). */}
      {pending ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${status}`}
          style={styles.textPress}
        >
          {text}
        </Pressable>
      ) : (
        text
      )}
      <View style={styles.action}>
        <PrimaryButton
          label={pending ? t("pay.timeoffView") : t("pay.timeoffRequest")}
          testID={buttonTestID}
          size="pill"
          variant={state.button === "off" ? "off" : pending ? "secondary" : "primary"}
          disabled={state.button === "off"}
          onPress={onPress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  textPress: { flex: 1, minWidth: 0 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  titleLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  title: { ...type.item, color: colors.ink },
  status: { ...type.small, color: colors.mutedInk },
  action: { flexShrink: 0, alignSelf: "center" },
  divider: { height: 1, backgroundColor: colors.neutralTint, marginVertical: 10 },
});
