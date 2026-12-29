import { useRef, useState } from "react";
import { Keyboard, ScrollView, StyleSheet } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { KeyboardScreen } from "@/components/ui/keyboard-screen";
import { colors, space, type } from "@/lib/theme";
import { AVAILABLE_HOURS, OFF_AVAILABILITY, type ManualAvailability } from "@/lib/availability";
import { useRosaAvailability } from "@/hooks/use-rosa-availability";
import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { MemberHeader } from "@/components/features/shell/member-header";
import { ShiftCard } from "@/components/features/today/shift-card";
import { NoTasksCard } from "@/components/features/today/no-tasks-card";
import { TodayTaskSheet } from "@/components/features/today/today-task-sheet";
import { TaskUpdates } from "@/components/features/today/task-updates";
import { ActiveFocusCard } from "@/components/features/today/active-focus-card";
import { RunLink } from "@/components/features/pantry/run-link";
import { DayCloseCard, type CloseReason } from "@/components/features/today/day-close-card";
import { MovedTasksBanner } from "@/components/features/today/moved-tasks-banner";
import { TodayTaskList } from "@/components/features/today/today-task-list";
import { LayoutSwitch } from "@/components/features/today/layout-switch";
import { HouseSwitcher } from "@/components/features/workplace/house-switcher";
import { PlaceTag } from "@/components/features/workplace/place-tag";
import { TeamDay } from "@/components/features/workplace/team-day";
import { useTodayLayout } from "@/hooks/use-today-layout";
import { useWorkplaces } from "@/hooks/use-workplaces";
import { FocusDeck } from "@/components/features/today/focus-deck";
import { getBoardClosed } from "@/services/api/household";
import { SHIFT_SECTION_ENABLED } from "@/lib/shift-section";
import { dayPhase, deckFor, focusIndex } from "@/lib/today";
import { QuickUtosFeed } from "@/components/features/utos/quick-utos-feed";
import { PrivateScratchpad } from "@/components/features/notes/PrivateScratchpad";
import { getMyHelperProfile } from "@/services/api/helper-profile";
import { getMyRestOffRequests } from "@/services/api/rest-off";
import { getMyLeave } from "@/services/api/leave";
import { HR_SECTION_ENABLED } from "@/lib/hr-section";
import { leaveCovers } from "@/lib/leave";
import { toIsoDate } from "@/lib/datetime-fields";
import { setHelperAvailability, setHelperOff } from "@/services/api/availability";
import {
  blockTicket,
  completeTicket,
  editMyTicket,
  getFocusTasks,
  getTodayProgress,
  getTodayTasks,
  startTicket,
  type FocusTask,
} from "@/services/api/tickets";
import { acknowledgeQuickUto, getPendingQuickUtos } from "@/services/api/quick-utos";
import { addTaskComment } from "@/services/api/ticket-comments";
import { formatClockTime } from "@/lib/format";
import type { TaskEdit } from "@/components/features/today/edit-task-form";
import { enqueueSyncAction } from "@/services/sqlite-queue";
import { uploadEvidenceImage } from "@/services/media-upload";
import { isOffline } from "@/lib/network";
import { Text } from "@/components/ui/text";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/ui/load-error";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { useT } from "@/lib/i18n/locale-context";
import { intlLocale } from "@/lib/i18n/instance";

/**
 * Today tab (roadmap Story 7; member reference pages 6, 9 and 10). The shift
 * card sits in the green header with the "Available?" switch; below it the
 * Focus / List / Hours switch, the Quick Utos feed, the day's tasks (opening
 * the task sheet) and her private notes, all kept live via
 * useRealtimeSubscription's postgres_changes listeners invalidating the
 * relevant query.
 */
export default function TodayScreen() {
  const t = useT();
  const queryClient = useQueryClient();
  const [ackingId, setAckingId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const pull = usePullRefresh();

  // Android only scrolls the note field itself above the keyboard, leaving
  // "Magdagdag ng tala" under it. The notes are last on the screen, so once
  // the keyboard is up and the screen has shrunk, scroll to the end
  // (device QA 2026-10-21, N-01).
  const showNoteButton = () => {
    const reveal = () => scrollRef.current?.scrollToEnd({ animated: true });
    if (Keyboard.isVisible()) return reveal();
    const shown = Keyboard.addListener("keyboardDidShow", () => {
      shown.remove();
      setTimeout(reveal, 100);
    });
  };

  const profileQuery = useQuery({
    queryKey: ["my-helper-profile"],
    queryFn: getMyHelperProfile,
  });
  const helperId = profileQuery.data?.id ?? null;
  // Every house she works in, and the one she's looking at (all by default).
  const places = useWorkplaces(profileQuery.data?.householdId ?? null);
  const [layout, setLayout] = useTodayLayout();

  const manual: ManualAvailability =
    profileQuery.data?.manualStatus === "available" && profileQuery.data.manualAvailableUntil
      ? { manual: "available", availableUntil: profileQuery.data.manualAvailableUntil }
      : OFF_AVAILABILITY;

  // Same key as My Pay and My Week, so one fetch serves all three.
  const restOffQuery = useQuery({
    queryKey: ["rest-off-requests", helperId],
    queryFn: () => getMyRestOffRequests(helperId as string),
    enabled: HR_SECTION_ENABLED && Boolean(helperId),
  });
  const leaveQuery = useQuery({
    queryKey: ["leave", helperId],
    queryFn: () => getMyLeave(helperId as string),
    enabled: HR_SECTION_ENABLED && Boolean(helperId),
  });
  // Approved leave today counts as off all day, like an approved day off.
  const todayIso = toIsoDate(new Date());
  // Copies saved on the phone can outlive the switch, so it is checked here too.
  const approvedTimeOff = !HR_SECTION_ENABLED
    ? []
    : [
        ...(restOffQuery.data ?? []).filter((r) => r.status === "approved"),
        ...(leaveQuery.data ?? [])
          .filter((l) => l.status === "approved" && leaveCovers(l, todayIso))
          .map(() => ({ restDate: todayIso, startTime: "00:00", endTime: "24:00" })),
      ];

  const availability = useRosaAvailability(
    profileQuery.data
      ? {
          shiftStart: profileQuery.data.shiftStart,
          shiftEnd: profileQuery.data.shiftEnd,
          breakStart: profileQuery.data.breakStart,
          breakEnd: profileQuery.data.breakEnd,
          weeklyRestDay: profileQuery.data.weeklyRestDay,
        }
      : null,
    manual,
    approvedTimeOff,
  );

  const invalidateProfile = () =>
    queryClient.invalidateQueries({ queryKey: ["my-helper-profile"] });
  // The profile is refetched before these resolve, so the switch settles on what was saved.
  const setAvailableMutation = useMutation({
    mutationFn: (hours: number) => setHelperAvailability(helperId as string, hours),
    onSuccess: invalidateProfile,
  });
  const setOffMutation = useMutation({
    mutationFn: () => setHelperOff(helperId as string),
    onSuccess: invalidateProfile,
  });
  // The "Available?" switch: on is the longest the old buttons offered, off ends it now.
  const setAvailable = async (on: boolean) => {
    if (!helperId) throw new Error("no profile");
    if (on) await setAvailableMutation.mutateAsync(AVAILABLE_HOURS);
    else await setOffMutation.mutateAsync();
  };

  // Every open task today; the card shows one and she swipes between them.
  // The key keeps its old name so other screens' refreshes still reach it.
  const focusTaskQuery = useQuery({
    queryKey: ["focus-task", helperId],
    queryFn: () => getFocusTasks(helperId as string),
    enabled: Boolean(helperId),
  });
  // The task she swiped to; null follows pickFocus's choice.
  const [chosenId, setChosenId] = useState<string | null>(null);

  // The whole day, for the task sheet when a row of the list is opened. Same key
  // as TodayTaskList, so it is one fetch.
  const todayTasksQuery = useQuery({
    queryKey: ["today-tasks", helperId],
    queryFn: () => getTodayTasks(helperId as string),
    enabled: Boolean(helperId),
  });
  // The task whose sheet is open. The id stays after it closes so the sheet can slide away.
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const openSheet = (id: string) => {
    setSheetId(id);
    setSheetVisible(true);
  };

  const progressQuery = useQuery({
    queryKey: ["today-progress", helperId],
    queryFn: () => getTodayProgress(helperId as string),
    enabled: Boolean(helperId),
  });

  // The manager closes the board from the web Pass; there's no realtime
  // channel on households, so check once a minute.
  const householdId = profileQuery.data?.householdId ?? null;
  const boardClosedQuery = useQuery({
    queryKey: ["board-closed", householdId],
    queryFn: () => getBoardClosed(householdId as string),
    enabled: Boolean(householdId),
    refetchInterval: 60_000,
  });

  const refreshToday = () => {
    queryClient.invalidateQueries({ queryKey: ["focus-task", helperId] });
    queryClient.invalidateQueries({ queryKey: ["today-progress", helperId] });
    queryClient.invalidateQueries({ queryKey: ["moved-tasks", helperId] });
    queryClient.invalidateQueries({ queryKey: ["today-tasks", helperId] });
    // A palengke run ticked off or unticked here changes the Pantry tab's receipt step.
    queryClient.invalidateQueries({ queryKey: ["palengke-ticket", helperId] });
  };

  const quickUtosQuery = useQuery({
    queryKey: ["quick-utos", helperId],
    queryFn: () => getPendingQuickUtos(helperId as string),
    enabled: Boolean(helperId),
  });

  const startMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      if (await isOffline()) {
        await enqueueSyncAction("start_ticket", { ticketId });
        return { queued: true };
      }
      await startTicket(ticketId);
      return { queued: false };
    },
    onMutate: async (ticketId) => {
      await queryClient.cancelQueries({ queryKey: ["focus-task", helperId] });
      const previous = queryClient.getQueryData<FocusTask[]>(["focus-task", helperId]);
      queryClient.setQueryData<FocusTask[]>(["focus-task", helperId], (old) =>
        old?.map((t) => (t.id === ticketId ? { ...t, status: "in_progress" } : t)),
      );
      return { previous };
    },
    onError: (_err, _ticketId, context) => {
      if (context) {
        queryClient.setQueryData(["focus-task", helperId], context.previous);
      }
    },
    onSuccess: (result) => {
      if (!result.queued) {
        refreshToday();
      }
    },
  });

  // Done, with an optional photo of the finished work. Offline, it queues
  // with the local photo (uploaded on reconnect, same as the palengke
  // receipt). Online, a failed upload leaves the task in progress rather than
  // marking it done without the photo she meant to attach.
  const [completeError, setCompleteError] = useState<string | null>(null);
  const completeMutation = useMutation({
    mutationFn: async ({
      ticketId,
      photoUri,
      taskHouseholdId,
    }: {
      ticketId: string;
      photoUri: string | null;
      /** The task's own house: its photo goes in that house's folder, for its managers. */
      taskHouseholdId: string;
    }) => {
      const householdId = taskHouseholdId || profileQuery.data?.householdId || "";
      if (await isOffline()) {
        await enqueueSyncAction("complete_ticket", { ticketId, householdId }, photoUri);
        return { queued: true };
      }
      let photoUrl: string | undefined;
      if (photoUri) {
        const uploaded = await uploadEvidenceImage(
          photoUri,
          `${householdId}/tickets/${ticketId}-${Date.now()}.jpg`,
        );
        photoUrl = uploaded.signedUrl;
      }
      await completeTicket(ticketId, photoUrl);
      return { queued: false };
    },
    onMutate: async ({ ticketId }) => {
      setCompleteError(null);
      await queryClient.cancelQueries({ queryKey: ["focus-task", helperId] });
      const previous = queryClient.getQueryData<FocusTask[]>(["focus-task", helperId]);
      queryClient.setQueryData<FocusTask[]>(["focus-task", helperId], (old) =>
        old?.filter((t) => t.id !== ticketId),
      );
      // On to whatever comes next, not a neighbour of the one just finished.
      setChosenId(null);
      return { previous };
    },
    onError: (_err, vars, context) => {
      if (context) {
        queryClient.setQueryData(["focus-task", helperId], context.previous);
      }
      setCompleteError(
        vars.photoUri ? t("today.hindiNaUploadAngLitrato") : t("today.hindiNaSaveSubukanUlit"),
      );
    },
    onSuccess: (result) => {
      if (!result.queued) {
        refreshToday();
      }
    },
  });

  // "Can't now": on hold with her reason. Shown as on hold straight away, and
  // the card moves on to her next task.
  const holdMutation = useMutation({
    mutationFn: async ({ ticketId, reason }: { ticketId: string; reason: string }) => {
      if (await isOffline()) {
        await enqueueSyncAction("block_ticket", { ticketId, reason });
        return { queued: true };
      }
      await blockTicket(ticketId, reason);
      return { queued: false };
    },
    onMutate: async ({ ticketId, reason }) => {
      await queryClient.cancelQueries({ queryKey: ["focus-task", helperId] });
      const previous = queryClient.getQueryData<FocusTask[]>(["focus-task", helperId]);
      queryClient.setQueryData<FocusTask[]>(["focus-task", helperId], (old) =>
        old?.map((t) => (t.id === ticketId ? { ...t, status: "blocked", blockReason: reason } : t)),
      );
      setChosenId(null);
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context) {
        queryClient.setQueryData(["focus-task", helperId], context.previous);
      }
    },
    onSuccess: (result) => {
      if (!result.queued) {
        refreshToday();
      }
    },
  });

  // Her own fix to a task's time or note (O31). Online only: a time she moved
  // while offline could land after the manager moved it too. A moved time is
  // also posted to the task's updates, so the manager's Pass shows who moved
  // it and from when; that note is best effort, the move itself is what counts.
  const editMutation = useMutation({
    mutationFn: async ({ task, edit }: { task: FocusTask; edit: TaskEdit }) => {
      if (await isOffline()) {
        throw new Error(OFFLINE);
      }
      await editMyTicket(task.id, edit);
      if (new Date(edit.scheduledStart).getTime() !== new Date(task.scheduledStart).getTime()) {
        await addTaskComment(
          task.id,
          t("today.inilipatKoSaDati", {
            v1: whenLabel(edit.scheduledStart),
            v2: whenLabel(task.scheduledStart),
          }),
        ).catch((err) =>
          console.warn("[today] Couldn't post the move note:", (err as Error).message),
        );
      }
    },
    onSuccess: () => {
      setChosenId(null);
      refreshToday();
      queryClient.invalidateQueries({ queryKey: ["my-week", helperId] });
    },
  });
  const editError = editMutation.isError
    ? editMutation.error.message === OFFLINE
      ? t("today.kailanganNgInternetParaI")
      : t("today.hindiNaSaveSubukanUlit")
    : null;

  const ackMutation = useMutation({
    mutationFn: ({ id, ack }: { id: string; ack: "seen" | "done" }) => acknowledgeQuickUto(id, ack),
    onMutate: ({ id }) => setAckingId(id),
    onSettled: () => {
      setAckingId(null);
      queryClient.invalidateQueries({ queryKey: ["quick-utos", helperId] });
    },
  });

  useRealtimeSubscription(
    helperId,
    {
      onTicketChange: refreshToday,
      onQuickUtoChange: () => queryClient.invalidateQueries({ queryKey: ["quick-utos", helperId] }),
    },
    profileQuery.data?.householdId,
    places.otherHouseholdIds,
  );

  // The close replaces the next task once her day is over -- unless she has
  // opted in as Available. A task she already started, or one the manager
  // deliberately sent off-hours, still shows under it.
  const phase = profileQuery.data ? dayPhase(new Date(), profileQuery.data) : "on_shift";
  const closeReason: CloseReason | null = boardClosedQuery.data
    ? "closed"
    : availability.status === "available"
      ? null
      : phase === "rest_day" || phase === "night" || phase === "after_shift"
        ? phase
        : null;
  const progress = progressQuery.data;
  const allDone = Boolean(progress && progress.total > 0 && progress.done === progress.total);
  const deck = deckFor(
    (focusTaskQuery.data ?? []).filter(
      (t) => places.house === "all" || t.householdId === places.house,
    ),
    Boolean(closeReason),
  );
  const deckIndex = focusIndex(deck, chosenId);
  const focusTask = deckIndex >= 0 ? deck[deckIndex] : null;

  // The open sheet's task: from the focus deck, else a row of today's list.
  const sheetTask =
    (sheetId
      ? ((focusTaskQuery.data ?? []).find((x) => x.id === sheetId) ??
        (todayTasksQuery.data ?? []).find((x) => x.id === sheetId))
      : null) ?? null;

  return (
    <KeyboardScreen>
      <MemberHeader greeting>
        {profileQuery.isError || !SHIFT_SECTION_ENABLED ? null : (
          <ShiftCard
            profile={profileQuery.data ?? null}
            availability={availability}
            onSetAvailable={setAvailable}
          />
        )}
      </MemberHeader>
      <ScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={pull.control}
      >
        {profileQuery.isLoading ? (
          <Skeleton />
        ) : profileQuery.isError || !profileQuery.data ? (
          <LoadError
            message={t(
              SHIFT_SECTION_ENABLED ? "today.hindiMaLoadAngShift" : "today.hindiMaLoadAngTask",
            )}
            onRetry={() => void profileQuery.refetch()}
            retrying={profileQuery.isFetching}
          />
        ) : (
          <>
            <LayoutSwitch value={layout} onChange={setLayout} />
            <HouseSwitcher places={places} allowAll />

            <QuickUtosFeed
              // With more than one house, say which one is asking.
              utosList={(quickUtosQuery.data ?? []).map((u) => {
                const from = places.multi ? places.houseName(u.householdId) : null;
                return from ? { ...u, senderName: `${u.senderName} · ${from}` } : u;
              })}
              onAck={(id, ack) => ackMutation.mutate({ id, ack })}
              ackingId={ackingId}
            />

            {layout !== "focus" ? null : focusTaskQuery.isLoading ? (
              <Skeleton header={false} />
            ) : focusTaskQuery.isError ? (
              <LoadError
                message={t("today.hindiMaLoadAngTask")}
                onRetry={() => void focusTaskQuery.refetch()}
                retrying={focusTaskQuery.isFetching}
              />
            ) : (
              <>
                {closeReason ? (
                  <DayCloseCard reason={closeReason} progress={progress} />
                ) : !focusTask && allDone ? (
                  <DayCloseCard reason="all_done" progress={progress} />
                ) : null}

                {focusTask ? (
                  <>
                    {closeReason &&
                    (SHIFT_SECTION_ENABLED || focusTask.status === "in_progress") ? (
                      <Text style={[type.small, styles.afterHoursNote]}>
                        {focusTask.status === "in_progress"
                          ? t("today.tapusinMoLangItongSinimulan")
                          : t("today.ipinadalaItoKahitOffShift")}
                      </Text>
                    ) : null}
                    <PlaceTag
                      places={places}
                      householdId={focusTask.householdId}
                      from={focusTask.from}
                      to={focusTask.to}
                    />
                    <RunLink ticketId={focusTask.id} />
                    <FocusDeck
                      count={deck.length}
                      index={deckIndex}
                      onIndexChange={(next) => setChosenId(deck[next].id)}
                    >
                      <ActiveFocusCard
                        key={focusTask.id}
                        task={focusTask}
                        myUserId={profileQuery.data.userId}
                        onOpen={() => openSheet(focusTask.id)}
                        onStart={() => startMutation.mutate(focusTask.id)}
                        onComplete={(photoUri) =>
                          completeMutation.mutate({
                            ticketId: focusTask.id,
                            photoUri,
                            taskHouseholdId: focusTask.householdId,
                          })
                        }
                        isStarting={startMutation.isPending}
                        isCompleting={completeMutation.isPending}
                      />
                    </FocusDeck>
                    {completeError ? (
                      <Text style={[type.small, styles.errorText]} accessibilityLiveRegion="polite">
                        {completeError}
                      </Text>
                    ) : null}
                  </>
                ) : !closeReason && !allDone ? (
                  <NoTasksCard />
                ) : null}
              </>
            )}

            {/* After the task to do now: a manager moved one of hers. */}
            <MovedTasksBanner helperId={profileQuery.data.id} />

            {/* "Focus" steps through the day one task at a time; the whole list
                is its own layout (audit 2026-10-29). */}
            {layout === "focus" ? null : (
              <TodayTaskList
                helperId={profileQuery.data.id}
                householdId={profileQuery.data.householdId}
                onChanged={refreshToday}
                onOpen={openSheet}
                places={places}
                variant={layout === "timeline" ? "timeline" : "list"}
              />
            )}

            <TeamDay places={places} helperId={profileQuery.data.id} />

            <PrivateScratchpad
              helperId={profileQuery.data.id}
              householdId={profileQuery.data.householdId}
              userId={profileQuery.data.userId}
              station={profileQuery.data.station}
              onDraftFocus={showNoteButton}
            />

            {/* A fresh sheet per task: ticked steps and a half-typed reason never carry over. */}
            <TodayTaskSheet
              key={sheetId ?? "none"}
              task={sheetTask}
              visible={sheetVisible && sheetTask !== null}
              onClose={() => setSheetVisible(false)}
              myUserId={profileQuery.data.userId}
              onStart={() => sheetTask && startMutation.mutate(sheetTask.id)}
              onComplete={(photoUri) =>
                sheetTask &&
                completeMutation.mutate({
                  ticketId: sheetTask.id,
                  photoUri,
                  taskHouseholdId: sheetTask.householdId,
                })
              }
              onCantNow={(reason) =>
                sheetTask && holdMutation.mutate({ ticketId: sheetTask.id, reason })
              }
              onEdit={(edit) =>
                sheetTask
                  ? editMutation.mutateAsync({
                      task: sheetTask as FocusTask,
                      edit,
                    })
                  : Promise.reject(new Error("no task"))
              }
              isStarting={startMutation.isPending}
              isCompleting={completeMutation.isPending}
              isHolding={holdMutation.isPending}
              isEditing={editMutation.isPending}
              editError={editError}
              updates={
                sheetVisible && sheetTask ? (
                  <TaskUpdates ticketId={sheetTask.id} myUserId={profileQuery.data.userId} />
                ) : undefined
              }
            />
          </>
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}

/** The edit's "no internet" refusal, so the message is chosen in her language when shown. */
const OFFLINE = "offline";

/** "3:00 PM" today, "Oct 6, 3:00 PM" on another day: for the move note. */
function whenLabel(iso: string): string {
  const at = new Date(iso);
  const time = formatClockTime(iso);
  return toIsoDate(at) === toIsoDate(new Date())
    ? time
    : `${at.toLocaleDateString(intlLocale(), { month: "short", day: "numeric" })}, ${time}`;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: space.screenSide,
    gap: space.cardGap,
  },
  errorText: {
    color: colors.apricotDeep,
    textAlign: "center",
    paddingVertical: 8,
  },
  afterHoursNote: {
    color: colors.apricotDeep,
    paddingHorizontal: 4,
  },
});
