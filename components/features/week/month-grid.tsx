import { StyleSheet, View } from "react-native";

import { colors, fonts, type } from "@/lib/theme";
import { toIsoDate } from "@/lib/datetime-fields";
import { mondayFirst, type WeekDay, type WeekTicket } from "@/lib/week";
import { trList } from "@/lib/i18n/instance";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { useT } from "@/lib/i18n/locale-context";

const DOTS = 3;
const CIRCLE = 26;
const RING = 3;

/**
 * Her month at a glance, Monday first (reference page 9). Today is a filled
 * header-green circle with a white Bold number, her rest days an Apricot tint
 * circle with an apricot-deep number, and days from the months either side are
 * Faint. A small dot under the number for each task (up to three), a ring
 * around the day with an approved day off. Tapping a day selects it; the
 * screen shows that day's plan under the grid.
 */
export function MonthGrid<T extends WeekTicket>({
  days,
  month,
  selectedIso,
  onSelectDay,
}: {
  days: WeekDay<T>[];
  /** 0-11; days from the months either side are Faint. */
  month: number;
  /** YYYY-MM-DD of the selected day, if any. */
  selectedIso: string | null;
  onSelectDay: (date: Date) => void;
}) {
  const t = useT();
  return (
    <View style={styles.grid}>
      {mondayFirst(trList("dates.daysShort")).map((name) => (
        <Text key={name} style={styles.weekday} accessibilityElementsHidden>
          {name}
        </Text>
      ))}
      {days.map((day) => {
        const open = day.tickets.filter(
          (task) => task.status !== "done" && task.status !== "cancelled",
        ).length;
        const approvedOff =
          day.timeOff.some((o) => o.status === "approved") ||
          day.leave.some((l) => l.status === "approved");
        const count =
          day.tickets.length === 0
            ? t("week.walangNakaSchedule2")
            : `${day.tickets.length === 1 ? t("week.taskOne") : t("week.taskMany", { n: day.tickets.length })}${
                open < day.tickets.length ? t("week.paAngGagawin", { open }) : ""
              }`;
        const summary = [
          day.label,
          day.isToday ? t("week.ngayon") : null,
          day.isRestDay ? t("week.restDay2") : null,
          approvedOff ? t("week.mayDayOff") : null,
          count,
        ]
          .filter(Boolean)
          .join(", ");
        const iso = toIsoDate(day.date);
        return (
          <DayCell
            key={day.date.toISOString()}
            testID={`week-month-day-${iso}`}
            day={day}
            inMonth={day.date.getMonth() === month}
            approvedOff={approvedOff}
            selected={selectedIso === iso}
            summary={summary}
            onPress={() => onSelectDay(day.date)}
          />
        );
      })}
    </View>
  );
}

function DayCell<T extends WeekTicket>({
  day,
  inMonth,
  approvedOff,
  selected,
  summary,
  onPress,
  testID,
}: {
  day: WeekDay<T>;
  inMonth: boolean;
  approvedOff: boolean;
  selected: boolean;
  summary: string;
  onPress: () => void;
  testID: string;
}) {
  const ring = useFocusRing();
  const rest = day.isRestDay && !day.isToday;
  return (
    <PressFeedback
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={summary}
      accessibilityState={{ selected }}
      {...ring.handlers}
      style={[styles.cell, ring.style]}
    >
      <View style={[styles.halo, selected && styles.haloSelected]}>
        <View
          style={[
            styles.circle,
            rest && styles.restCircle,
            day.isToday && styles.todayCircle,
            approvedOff && !day.isToday && styles.offCircle,
          ]}
        >
          <Text
            style={[
              styles.date,
              !inMonth && styles.outside,
              rest && inMonth && styles.restDate,
              day.isToday && styles.todayDate,
            ]}
          >
            {day.date.getDate()}
          </Text>
        </View>
      </View>
      <View style={styles.dots}>
        {day.tickets.slice(0, DOTS).map((task) => (
          <View
            key={task.id}
            style={[
              styles.dot,
              (task.status === "done" || task.status === "cancelled") && styles.dotDone,
            ]}
          />
        ))}
      </View>
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: {
    ...type.smallest,
    width: `${100 / 7}%`,
    textAlign: "center",
    color: colors.faint,
    paddingBottom: 4,
  },
  cell: {
    width: `${100 / 7}%`,
    minHeight: 48,
    alignItems: "center",
    paddingTop: 2,
    paddingBottom: 3,
  },
  halo: {
    width: CIRCLE + 2 * RING,
    height: CIRCLE + 2 * RING,
    borderRadius: (CIRCLE + 2 * RING) / 2,
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  haloSelected: { borderColor: colors.headerGreen },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  restCircle: { backgroundColor: colors.apricotTint },
  offCircle: { borderWidth: 1.5, borderColor: colors.apricotDeep },
  todayCircle: { backgroundColor: colors.headerGreen },
  date: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.ink },
  outside: { color: colors.faint },
  restDate: { color: colors.apricotDeep },
  todayDate: { fontFamily: fonts.bodyBold, color: colors.cardCream },
  dots: { flexDirection: "row", gap: 3, height: 4, marginTop: 1 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.headerGreen },
  dotDone: { opacity: 0.35 },
});
