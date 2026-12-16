import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, type } from "@/lib/theme";
import { toIsoDate } from "@/lib/datetime-fields";
import { formatShiftTime } from "@/lib/format";
import { civilTimeIn, dayRowKind, type WeekDay } from "@/lib/week";
import { useT } from "@/lib/i18n/locale-context";
import type { MessageKey } from "@/lib/i18n/instance";
import type { LeaveKind } from "@/services/api/leave";
import type { WeekTask } from "@/services/api/tickets";
import { Chip } from "@/components/ui/chip";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";

const LEAVE_LABEL: Record<LeaveKind, MessageKey> = {
  sil: "leaveKind.sil",
  in_kind: "leaveKind.inKindShort",
  unpaid: "leaveKind.unpaidShort",
  extra_paid: "leaveKind.extraPaidShort",
};

/** Sage tint at half strength over white: the pale sage drawn for today's row. */
const TODAY_WASH = "rgba(220,232,220,0.5)";

/**
 * One day of My week (reference page 9): the day in Bold (a green "Today" chip
 * beside it), the shift underneath with what is planned, and the day's tasks.
 * A rest day, and a day with approved leave or a day off, is an Apricot tint
 * row with centred words. Rows sit inside one card with thin dividers: the
 * card clips the first and last row to its rounded corners.
 */
export function DayRow({
  day,
  shiftLine,
  myUserId,
  timeZone,
  first,
  onOpenTask,
}: {
  day: WeekDay<WeekTask>;
  shiftLine: string;
  myUserId: string;
  timeZone?: string | null;
  /** The first row of a card has no divider above it. */
  first?: boolean;
  onOpenTask?: (task: WeekTask, day: WeekDay<WeekTask>) => void;
}) {
  const t = useT();
  const kind = dayRowKind(day);
  const centred = kind === "rest" || kind === "off";
  const approvedLeave = day.leave.filter((l) => l.status === "approved");
  const waitingLeave = day.leave.filter((l) => l.status === "pending");
  const approvedOff = day.timeOff.filter((o) => o.status === "approved");
  const waitingOff = day.timeOff.filter((o) => o.status === "pending");

  const leaveText = (l: (typeof day.leave)[number]) =>
    `${l.status === "approved" ? t("week.nakaLeave") : t("week.hinilingNaLeave")} · ${t(
      LEAVE_LABEL[l.kind],
    )}${l.status === "pending" ? t("week.naghihintayPa") : ""}`;
  const offText = (o: (typeof day.timeOff)[number]) =>
    `${o.status === "approved" ? t("week.dayOff") : t("week.hinilingNaDayOff")} · ${formatShiftTime(
      o.startTime,
    )} – ${formatShiftTime(o.endTime)}${o.status === "pending" ? t("week.naghihintayPa") : ""}`;

  const openTasks = day.tickets;
  return (
    <View
      testID={`week-day-${toIsoDate(day.date)}`}
      accessibilityLabel={`${day.label}${day.isRestDay ? t("week.restDay") : ""}`}
      style={[
        styles.row,
        !first && styles.divider,
        kind === "today" && styles.todayRow,
        centred && styles.apricotRow,
      ]}
    >
      <View style={[styles.head, centred && styles.headCentred]}>
        <Text
          style={[
            styles.dayLabel,
            centred && { color: colors.apricotDeep, textAlign: "center" },
            { flexShrink: 1 },
          ]}
        >
          {day.label}
        </Text>
        {day.isToday ? <Chip label={t("week.ngayon")} variant="green" /> : null}
      </View>

      {day.isRestDay ? <Text style={styles.restLine}>{t("week.restDayMoPahinga")}</Text> : null}
      {[...approvedLeave.map(leaveText), ...approvedOff.map(offText)].map((line, i) => (
        <Text key={`a${i}`} style={styles.offLine}>
          {line}
        </Text>
      ))}

      {!day.isRestDay && kind !== "off" ? (
        <View style={styles.planLine}>
          {shiftLine ? <Text style={styles.small}>{shiftLine}</Text> : null}
          {openTasks.length === 0 && waitingLeave.length === 0 && waitingOff.length === 0 ? (
            <Text style={styles.small}>
              {day.isPast ? t("week.walangNakaSchedule") : t("week.walaPangNakaSchedule")}
            </Text>
          ) : null}
        </View>
      ) : null}
      {[...waitingLeave.map(leaveText), ...waitingOff.map(offText)].map((line, i) => (
        <Text key={`w${i}`} style={[styles.small, centred && styles.centredText]}>
          {line}
        </Text>
      ))}

      {openTasks.length > 0 ? (
        <View style={styles.tasks}>
          {openTasks.map((task) => (
            <TaskLine
              key={task.id}
              task={task}
              day={day}
              myUserId={myUserId}
              timeZone={timeZone}
              onOpen={onOpenTask}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function TaskLine({
  task,
  day,
  myUserId,
  timeZone,
  onOpen,
}: {
  task: WeekTask;
  day: WeekDay<WeekTask>;
  myUserId: string;
  timeZone?: string | null;
  onOpen?: (task: WeekTask, day: WeekDay<WeekTask>) => void;
}) {
  const t = useT();
  const ring = useFocusRing();
  const cancelled = task.status === "cancelled";
  // Done and cancelled both read as settled: muted and struck through.
  const done = task.status === "done" || cancelled;
  const wall = civilTimeIn(Date.parse(task.scheduledStart), timeZone);
  const time = wall ? formatShiftTime(`${wall.hour}:${wall.minute}`) : "";
  const from =
    task.createdById === myUserId
      ? t("week.fromYou")
      : task.createdByName
        ? t("week.mulaKay", { createdByName: task.createdByName })
        : null;

  const body = (
    <>
      <Text style={styles.time}>{time}</Text>
      <View style={styles.taskBody}>
        <View style={styles.titleLine}>
          {task.status === "done" ? (
            <Ionicons
              name="checkmark-circle"
              size={15}
              color={colors.headerGreen}
              accessibilityLabel={t("week.taposNa")}
            />
          ) : null}
          <Text style={[styles.title, done && styles.done]}>{task.title}</Text>
          {task.appointmentTitle ? (
            <Chip label={t("week.eventPrep")} variant="apricot" small />
          ) : null}
        </View>
        {task.appointmentTitle ? (
          <Text style={styles.small}>
            {t("week.forAppointment", { title: task.appointmentTitle })}
          </Text>
        ) : null}
        {from ? <Text style={styles.small}>{from}</Text> : null}
        <View style={styles.chips}>
          {task.moved ? <Chip label={t("week.inilipat")} variant="apricot" small /> : null}
          {task.waiting ? <Chip label={t("week.pagBukasNgBoard")} variant="grey" small /> : null}
          {task.status === "blocked" ? (
            <Chip label={t("week.nakaHold")} variant="rose" small />
          ) : null}
          {cancelled ? <Chip label={t("week.kinanselaNgManager")} variant="grey" small /> : null}
        </View>
      </View>
    </>
  );

  if (!onOpen) return <View style={styles.task}>{body}</View>;
  return (
    <PressFeedback
      testID={`week-task-${task.id}`}
      onPress={() => onOpen(task, day)}
      accessibilityRole="button"
      accessibilityLabel={`${time} ${task.title}`}
      {...ring.handlers}
      style={[styles.task, styles.pressable, ring.style]}
    >
      {body}
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 12, paddingVertical: 10, gap: 3 },
  divider: { borderTopWidth: 1, borderTopColor: colors.neutralTint },
  todayRow: { backgroundColor: TODAY_WASH },
  apricotRow: { backgroundColor: colors.apricotTint, alignItems: "center" },
  head: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  headCentred: { justifyContent: "center" },
  dayLabel: { ...type.cardTitle, color: colors.ink },
  restLine: { ...type.small, color: colors.ink, textAlign: "center" },
  offLine: { ...type.item, color: colors.apricotDeep, textAlign: "center" },
  planLine: { flexDirection: "row", flexWrap: "wrap", columnGap: 12 },
  small: { ...type.small, color: colors.mutedInk },
  centredText: { textAlign: "center" },
  tasks: { alignSelf: "stretch", marginTop: 4, gap: 8 },
  task: { flexDirection: "row", gap: 10 },
  pressable: { minHeight: 44, alignItems: "flex-start", paddingVertical: 2 },
  time: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 18,
    color: colors.faint,
    width: 62,
  },
  taskBody: { flex: 1, gap: 2 },
  titleLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  title: { ...type.body, color: colors.ink, flexShrink: 1 },
  done: { color: colors.mutedInk, textDecorationLine: "line-through" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
