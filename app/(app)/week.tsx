import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { HR_SECTION_ENABLED } from "@/lib/hr-section";
import { useT } from "@/lib/i18n/locale-context";
import { colors, radii, space, type } from "@/lib/theme";
import { shiftHoursLabel, shortShiftTime } from "@/lib/shift-chips";
import { SHIFT_SECTION_ENABLED } from "@/lib/shift-section";
import { taskSheetLabel } from "@/lib/task-label";
import { TaskSheetView } from "@/components/features/today/task-sheet";
import { TaskPhotos } from "@/components/features/today/task-photos";
import { toIsoDate } from "@/lib/datetime-fields";
import {
  monthNames,
  addDays,
  buildDays,
  householdToday,
  monthFromOffset,
  monthRange,
  rangeLabel,
  weekStartFromOffset,
  type WeekDay,
  type WeekTimeOff,
} from "@/lib/week";
import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { MemberHeader } from "@/components/features/shell/member-header";
import { DayRow } from "@/components/features/week/day-row";
import { MonthGrid } from "@/components/features/week/month-grid";
import { getMyHelperProfile } from "@/services/api/helper-profile";
import { getHouseholdCutoff } from "@/services/api/cutoff";
import { getMyLeave } from "@/services/api/leave";
import { getMyRestOffRequests } from "@/services/api/rest-off";
import { getMyTasksBetween, type WeekTask } from "@/services/api/tickets";
import { Card } from "@/components/ui/card";
import { PressFeedback } from "@/components/ui/press-feedback";
import { SegmentedSwitch } from "@/components/ui/segmented-switch";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/ui/load-error";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { usePullRefresh } from "@/hooks/use-pull-refresh";

type Mode = "week" | "month";

/** The query window is padded so a household in another zone than the phone still gets its days. */
const ZONE_PAD_DAYS = 2;

/**
 * My Week (concept doc section 7, "the dignity win"): her shift, break and
 * rest day, her days off, and what's scheduled for her, so she can see her
 * rest coming and plan her own life around a predictable week. Monday to
 * Sunday, paged by week, or a whole month. "Today" is the household's day, not
 * the phone's. Only her own tickets: never the household's whole calendar.
 */
export default function WeekScreen() {
  const t = useT();
  return (
    <View style={styles.screen}>
      <MemberHeader
        title={t("tabs.week")}
        accent={t("shell.accentWeek")}
        tip={{
          title: t("tabs.week"),
          body: t("week.angShiftMoAngRest"),
          label: t("shell.tipLabel", { title: t("tabs.week") }),
        }}
      />
      <WeekContent />
    </View>
  );
}

function NavButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: "chevron-back" | "chevron-forward";
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const ring = useFocusRing();
  return (
    <PressFeedback
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...ring.handlers}
      style={[styles.navButton, ring.style]}
    >
      <Ionicons name={icon} size={22} color={colors.headerGreen} />
    </PressFeedback>
  );
}

function WeekContent() {
  const queryClient = useQueryClient();
  const pull = usePullRefresh();
  const t = useT();
  const [mode, setMode] = useState<Mode>("week");
  // Pages relative to the household's today, so the household clock decides.
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<WeekTask | null>(null);
  const backRing = useFocusRing();

  const profileQuery = useQuery({
    queryKey: ["my-helper-profile"],
    queryFn: getMyHelperProfile,
  });
  const profile = profileQuery.data;
  const helperId = profile?.id ?? null;

  // The household's own clock (same key as My Pay, so one fetch serves both).
  const paydayInterval = profile?.paydayInterval ?? null;
  const cutoffQuery = useQuery({
    queryKey: ["household-cutoff", paydayInterval],
    queryFn: () => getHouseholdCutoff(paydayInterval as "semi_monthly" | "monthly"),
    enabled: Boolean(paydayInterval),
  });
  const timeZone = cutoffQuery.data?.timezone ?? null;
  const now = new Date();
  const today = householdToday(now, timeZone);

  const month = monthFromOffset(today, monthOffset);
  const range =
    mode === "week"
      ? { start: weekStartFromOffset(today, weekOffset), count: 7 }
      : monthRange(month.year, month.month);
  const from = addDays(range.start, -ZONE_PAD_DAYS);
  const to = addDays(range.start, range.count + ZONE_PAD_DAYS);

  const weekQuery = useQuery({
    queryKey: ["my-week", helperId, from.toISOString(), to.toISOString()],
    queryFn: () => getMyTasksBetween(helperId as string, from, to),
    enabled: Boolean(helperId),
  });
  // Same key as My Pay and Today, so one fetch serves all three.
  const restOffQuery = useQuery({
    queryKey: ["rest-off-requests", helperId],
    queryFn: () => getMyRestOffRequests(helperId as string),
    enabled: HR_SECTION_ENABLED && Boolean(helperId),
  });

  // Same key as My Pay, so one fetch serves both.
  const leaveQuery = useQuery({
    queryKey: ["leave", helperId],
    queryFn: () => getMyLeave(helperId as string),
    enabled: HR_SECTION_ENABLED && Boolean(helperId),
  });

  useRealtimeSubscription(
    helperId,
    { onTicketChange: () => queryClient.invalidateQueries({ queryKey: ["my-week", helperId] }) },
    profile?.householdId,
  );

  const hours =
    SHIFT_SECTION_ENABLED && profile
      ? (shiftHoursLabel(profile.shiftStart, profile.shiftEnd) ?? "") +
        (profile.breakStart && profile.breakEnd
          ? t("week.break", {
              v1: shortShiftTime(profile.breakStart),
              v2: shortShiftTime(profile.breakEnd),
            })
          : "")
      : "";
  const shiftLine = hours ? t("week.shiftLabel", { hours }) : "";

  const showingNow = mode === "week" ? weekOffset === 0 : monthOffset === 0;
  const step = (dir: -1 | 1) => {
    if (mode === "week") setWeekOffset((o) => o + dir);
    else setMonthOffset((o) => o + dir);
    setSelected(null);
  };
  const goToday = () => {
    setWeekOffset(0);
    setMonthOffset(0);
    setSelected(null);
  };

  const timeOff: WeekTimeOff[] = HR_SECTION_ENABLED ? (restOffQuery.data ?? []) : [];
  const days: WeekDay<WeekTask>[] = profile
    ? buildDays(
        range.start,
        range.count,
        now,
        profile.weeklyRestDay,
        weekQuery.data ?? [],
        timeOff,
        HR_SECTION_ENABLED ? (leaveQuery.data ?? []) : [],
        timeZone,
      )
    : [];

  // The plan under the month grid: the day she tapped, else today when it is on show.
  const selectedDay =
    days.find((d) => toIsoDate(d.date) === selected) ?? days.find((d) => d.isToday) ?? null;

  const loading =
    profileQuery.isLoading ||
    weekQuery.isLoading ||
    (Boolean(paydayInterval) && cutoffQuery.isLoading);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={pull.control}
    >
      <Card style={styles.controls}>
        <SegmentedSwitch<Mode>
          testID="week-view-switch"
          accessibilityLabel={t("week.viewLabel")}
          value={mode}
          onChange={setMode}
          options={[
            { key: "week", label: t("week.linggo"), testID: "week-view-week" },
            { key: "month", label: t("week.buwan"), testID: "week-view-month" },
          ]}
        />
        <View style={styles.nav}>
          <NavButton
            testID="week-prev"
            icon="chevron-back"
            label={mode === "week" ? t("week.nakaraangLinggo") : t("week.nakaraangBuwan")}
            onPress={() => step(-1)}
          />
          <View style={styles.navCenter}>
            <Text style={styles.navLabel}>
              {mode === "week"
                ? rangeLabel(range.start, 7)
                : t("dates.monthYear", { month: monthNames()[month.month], year: month.year })}
            </Text>
            {!showingNow ? (
              <PressFeedback
                testID="week-back-to-today"
                hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                onPress={goToday}
                accessibilityRole="button"
                {...backRing.handlers}
                style={backRing.style}
              >
                <Text style={styles.navToday}>{t("week.bumalikSaNgayon")}</Text>
              </PressFeedback>
            ) : null}
          </View>
          <NavButton
            testID="week-next"
            icon="chevron-forward"
            label={mode === "week" ? t("week.susunodNaLinggo") : t("week.susunodNaBuwan")}
            onPress={() => step(1)}
          />
        </View>
      </Card>

      {loading ? (
        <Skeleton header={false} lines={4} />
      ) : !profile || weekQuery.isError ? (
        <LoadError
          message={t("week.hindiMaLoadAngLinggo")}
          onRetry={() => void pull.refresh()}
          retrying={profileQuery.isFetching || weekQuery.isFetching}
        />
      ) : mode === "month" ? (
        <>
          <Card>
            <MonthGrid
              days={days}
              month={month.month}
              selectedIso={selectedDay ? toIsoDate(selectedDay.date) : null}
              onSelectDay={(date) => setSelected(toIsoDate(date))}
            />
          </Card>
          {selectedDay ? (
            <Card style={styles.dayCard}>
              <View style={styles.clip}>
                <DayRow
                  first
                  day={selectedDay}
                  shiftLine={shiftLine}
                  myUserId={profile.userId}
                  timeZone={timeZone}
                  onOpenTask={(task) => setOpenTask(task)}
                />
              </View>
            </Card>
          ) : null}
        </>
      ) : (
        <Card style={styles.dayCard}>
          <View style={styles.clip}>
            {days.map((day, i) => (
              <DayRow
                key={day.date.toISOString()}
                first={i === 0}
                day={day}
                shiftLine={shiftLine}
                myUserId={profile.userId}
                timeZone={timeZone}
                onOpenTask={(task) => setOpenTask(task)}
              />
            ))}
          </View>
        </Card>
      )}
      <TaskSheetView
        visible={openTask !== null}
        onClose={() => setOpenTask(null)}
        timeLabel={openTask ? taskSheetLabel(openTask.scheduledStart) : ""}
        title={openTask?.title ?? ""}
        steps={[]}
        footer={
          openTask && profile ? (
            <TaskPhotos
              ticketId={openTask.id}
              householdId=""
              myUserId={profile.userId}
              canAdd={false}
            />
          ) : undefined
        }
        testID="week-task-sheet"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  content: {
    paddingHorizontal: space.screenSide,
    paddingVertical: space.cardGap,
    gap: space.cardGap,
  },
  controls: { gap: 4 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  navButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  navCenter: { flex: 1, alignItems: "center", gap: 2 },
  navLabel: { ...type.cardTitle, color: colors.ink, textAlign: "center" },
  navToday: { ...type.chip, color: colors.headerGreen, paddingVertical: 4 },
  dayCard: { padding: 0 },
  /** Clips the first and last row to the card's rounded corners. */
  clip: { borderRadius: radii.card - 1, overflow: "hidden" },
});
