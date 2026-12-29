import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { colors, fonts, space, type } from "@/lib/theme";
import { formatClockTime, formatTimeSpan } from "@/lib/format";
import { isOffline } from "@/lib/network";
import { reopenedStatus } from "@/lib/today";
import { taskChips } from "@/lib/task-chips";
import {
  completeTicket,
  getTodayTasks,
  reopenTicket,
  type FocusTask,
  type TodayTask,
} from "@/services/api/tickets";
import { enqueueSyncAction } from "@/services/sqlite-queue";
import type { Workplaces } from "@/hooks/use-workplaces";
import { PlaceTag } from "@/components/features/workplace/place-tag";
import { NoTasksCard } from "@/components/features/today/no-tasks-card";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { useT } from "@/lib/i18n/locale-context";

/**
 * "Lahat ng task ngayon" (tester feedback: Today showed only one task). The
 * whole day as a shared checklist: she ticks a task off in whatever order she
 * does them, and unticks one she ticked by mistake (client feedback,
 * 2026-10-02). Tapping a task opens its sheet (steps, note, updates thread
 * with the household, Start, the photo and "Something wrong?" live there).
 *
 * "timeline" (her choice of Today layout, "Timeline") keeps it open and marks
 * where now falls in the day. With more than one house, each task says where
 * it is, and the house she picked narrows the list.
 */
export function TodayTaskList({
  helperId,
  householdId,
  onChanged,
  onOpen,
  places,
  variant = "list",
}: {
  helperId: string;
  householdId: string;
  /** Refreshes the rest of Today (focus card, tally) after a tick. */
  onChanged: () => void;
  /** Opens the task sheet for this task. */
  onOpen: (taskId: string) => void;
  places: Workplaces;
  variant?: "list" | "timeline";
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(true);
  const [toggleError, setToggleError] = useState<string | null>(null);
  // The timeline's "now", moved along once a minute.
  const [nowAt, setNowAt] = useState(() => Date.now());
  useEffect(() => {
    if (variant !== "timeline") return;
    const timer = setInterval(() => setNowAt(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [variant]);
  // Same key family as the focus card, so a ticket change refreshes both.
  const tasksQuery = useQuery({
    queryKey: ["today-tasks", helperId],
    queryFn: () => getTodayTasks(helperId),
  });

  // Tick: done, from any open status. Untick: back to where it was. Offline,
  // either one queues and replays on reconnect, like the focus card's Done.
  const toggleMutation = useMutation({
    mutationFn: async (task: TodayTask) => {
      const offline = await isOffline();
      if (task.status === "done") {
        if (offline) {
          await enqueueSyncAction("reopen_ticket", { ticketId: task.id, started: task.started });
          return { queued: true };
        }
        await reopenTicket(task.id, task.started);
        return { queued: false };
      }
      if (offline) {
        // The task's own house: its photo folder, if one is added on replay.
        await enqueueSyncAction("complete_ticket", {
          ticketId: task.id,
          householdId: task.householdId ?? householdId,
        });
        return { queued: true };
      }
      await completeTicket(task.id);
      return { queued: false };
    },
    onMutate: async (task) => {
      setToggleError(null);
      await queryClient.cancelQueries({ queryKey: ["today-tasks", helperId] });
      const previous = queryClient.getQueryData<TodayTask[]>(["today-tasks", helperId]);
      queryClient.setQueryData<TodayTask[]>(["today-tasks", helperId], (old) =>
        old?.map((t) =>
          t.id !== task.id
            ? t
            : task.status === "done"
              ? { ...t, status: reopenedStatus(task.started) }
              : { ...t, status: "done", blockReason: null },
        ),
      );
      // A ticked task leaves the focus card straight away; an unticked one
      // comes back with the refetch.
      if (task.status !== "done") {
        queryClient.setQueryData<FocusTask[]>(["focus-task", helperId], (old) =>
          old?.filter((t) => t.id !== task.id),
        );
      }
      return { previous };
    },
    onError: (_err, _task, context) => {
      if (context) queryClient.setQueryData(["today-tasks", helperId], context.previous);
      setToggleError(t("today.hindiNaSaveSubukanUlit"));
      onChanged();
    },
    onSuccess: (result) => {
      if (!result.queued) onChanged();
    },
  });

  const tasks = (tasksQuery.data ?? []).filter(
    (t) => places.house === "all" || t.householdId === places.house,
  );
  if (tasks.length === 0) {
    // Listahan and Oras say so too, not only Isa-isa (QA F-LM-010).
    return tasksQuery.isSuccess ? <NoTasksCard /> : null;
  }
  const done = tasks.filter((t) => t.status === "done").length;
  const timeline = variant === "timeline";
  const shown = open || timeline;
  // Where "now" falls: before the first task still to come.
  const nowIndex = timeline
    ? (() => {
        const i = tasks.findIndex((t) => new Date(t.scheduledStart).getTime() > nowAt);
        return i === -1 ? tasks.length : i;
      })()
    : -1;

  return (
    <Card testID="task-list" style={styles.card}>
      <PressFeedback
        testID="task-list-toggle"
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.header}
      >
        <View style={styles.headerText}>
          <Text style={[type.cardTitle, styles.title]}>{t("today.lahatNgTaskNgayon")}</Text>
          <Text style={[type.small, styles.sub]}>
            {t("today.doneOfTotal", { done, total: tasks.length })}
            {open && done < tasks.length ? t("today.iTsekAngNataposMo") : ""}
          </Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedInk} />
      </PressFeedback>

      {shown
        ? tasks.map((task, index) => (
            <View key={task.id}>
              {index === nowIndex ? <NowLine at={nowAt} /> : null}
              <TaskRow
                task={task}
                first={index === 0}
                places={places}
                onToggle={() => toggleMutation.mutate(task)}
                onOpen={() => onOpen(task.id)}
              />
            </View>
          ))
        : null}
      {shown && nowIndex === tasks.length ? <NowLine at={nowAt} /> : null}
      {shown && toggleError ? (
        <Text style={[type.small, styles.error]} accessibilityLiveRegion="polite">
          {toggleError}
        </Text>
      ) : null}
    </Card>
  );
}

function TaskRow({
  task,
  first,
  places,
  onToggle,
  onOpen,
}: {
  task: TodayTask;
  first: boolean;
  places: Workplaces;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const t = useT();
  const ring = useFocusRing();
  const isDone = task.status === "done";
  return (
    <View testID={`task-row-${task.id}`} style={[styles.row, !first && styles.divider]}>
      <PressFeedback
        testID={`task-check-${task.id}`}
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isDone }}
        accessibilityLabel={task.title}
        accessibilityHint={
          isDone ? t("today.ibalikBilangHindiPaTapos") : t("today.markahangTaposNa")
        }
        hitSlop={6}
        style={styles.check}
      >
        <Ionicons
          name={isDone ? "checkmark-circle" : "ellipse-outline"}
          size={28}
          color={isDone ? colors.headerGreen : colors.mutedInk}
        />
      </PressFeedback>
      <PressFeedback
        testID={`task-open-${task.id}`}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={task.title}
        {...ring.handlers}
        style={[styles.rowTap, ring.style]}
      >
        <View style={styles.rowMain}>
          <Text style={styles.time}>
            {formatTimeSpan(task.scheduledStart, task.durationMinutes)}
          </Text>
          <Text style={[type.item, styles.taskTitle, isDone && styles.taskDone]} numberOfLines={2}>
            {task.title}
          </Text>
          <PlaceTag places={places} householdId={task.householdId} from={task.from} to={task.to} />
        </View>
        {taskChips(task.status).map((c) => (
          <Chip key={c.key} variant={c.variant} label={t(c.key)} small />
        ))}
        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
      </PressFeedback>
    </View>
  );
}

/** "Ngayon": where the clock is, in the timeline layout. */
function NowLine({ at }: { at: number }) {
  const t = useT();
  return (
    <View style={styles.nowLine} accessibilityLabel={t("today.ngayon")}>
      <Text style={[type.chip, styles.nowText]}>
        {t("today.nowAt", { time: formatClockTime(new Date(at).toISOString()) })}
      </Text>
      <View style={styles.nowRule} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 4 },
  header: { flexDirection: "row", alignItems: "center", minHeight: 52, gap: 12 },
  headerText: { flex: 1 },
  title: { color: colors.ink },
  sub: { color: colors.mutedInk },
  row: { flexDirection: "row", alignItems: "center", gap: 2 },
  divider: { borderTopWidth: 1, borderTopColor: colors.neutralTint },
  check: { width: 40, minHeight: 52, alignItems: "flex-start", justifyContent: "center" },
  rowTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 52,
    paddingVertical: 8,
  },
  rowMain: { flex: 1, gap: 2 },
  time: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 18, color: colors.faint },
  taskTitle: { color: colors.ink },
  taskDone: { color: colors.faint, textDecorationLine: "line-through" },
  error: { color: colors.apricotDeep, paddingBottom: space.cardPadding },
  nowLine: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  nowText: { color: colors.apricotDeep },
  nowRule: { flex: 1, height: 2, borderRadius: 1, backgroundColor: colors.apricot },
});
