import { StyleSheet, View } from "react-native";

import { colors, fonts, type } from "@/lib/theme";
import { formatTimeSpan } from "@/lib/format";
import { taskChips } from "@/lib/task-chips";
import type { FocusTask } from "@/services/api/tickets";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PressFeedback } from "@/components/ui/press-feedback";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { useT } from "@/lib/i18n/locale-context";

/**
 * The Today tab's single task (roadmap Story 7, step 2 / plan.md 3.2 "Active
 * Focus Card"), drawn with the shared parts (member reference pages 6 and 9):
 * status chips, the time in Medium faint, the title in Bold. Tapping the card
 * opens the task sheet, where the steps, the photo, "Something wrong?" and the
 * edit live. The one button on the card keeps the quick path: Start, then
 * Done. A task on hold has no button; its reason is in the sheet.
 */
export function ActiveFocusCard({
  task,
  myUserId,
  onOpen,
  onStart,
  onComplete,
  isStarting,
  isCompleting,
}: {
  task: FocusTask;
  /** Her auth user id, to tell her own promoted notes from a manager's asks. */
  myUserId: string;
  onOpen: () => void;
  onStart: () => void;
  /** Finishes without a photo; the sheet is where one is added. */
  onComplete: (photoUri: string | null) => void;
  isStarting: boolean;
  isCompleting: boolean;
}) {
  const t = useT();
  const ring = useFocusRing();
  const from =
    task.createdById === myUserId
      ? t("today.ikawAngNagdagdagNito")
      : task.createdByName
        ? t("today.fromName", { name: task.createdByName })
        : null;

  return (
    <Card testID="focus-card" style={styles.card}>
      <PressFeedback
        testID="focus-open"
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={task.title}
        {...ring.handlers}
        style={[styles.body, ring.style]}
      >
        <View style={styles.chips}>
          {taskChips(task.status, task.afterHours).map((c) => (
            <Chip key={c.key} variant={c.variant} label={t(c.key)} />
          ))}
        </View>
        <Text style={styles.time}>{formatTimeSpan(task.scheduledStart, task.durationMinutes)}</Text>
        <Text style={[type.cardTitle, styles.title]}>{task.title}</Text>
        {from ? <Text style={[type.small, styles.muted]}>{from}</Text> : null}
        {task.notes ? <Text style={[type.body, styles.muted]}>{task.notes}</Text> : null}
      </PressFeedback>

      {task.status === "todo" ? (
        <PrimaryButton
          testID="focus-start"
          label={t("today.simulan")}
          size="compact"
          loading={isStarting}
          onPress={() => {
            if (!isStarting) onStart();
          }}
        />
      ) : null}
      {task.status === "in_progress" ? (
        <PrimaryButton
          testID="focus-done"
          label={t("today.taposNa")}
          size="compact"
          loading={isCompleting}
          onPress={() => {
            if (!isCompleting) onComplete(null);
          }}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  body: { gap: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 2 },
  time: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 18, color: colors.faint },
  title: { color: colors.ink },
  muted: { color: colors.mutedInk },
});
