import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, type } from "@/lib/theme";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { useT } from "@/lib/i18n/locale-context";

export interface SheetStep {
  id: string;
  label: string;
  done: boolean;
}

function StepRow({
  step,
  first,
  onToggle,
}: {
  step: SheetStep;
  first: boolean;
  onToggle?: (id: string) => void;
}) {
  const ring = useFocusRing();
  const box = (
    <View style={[styles.box, step.done && styles.boxDone]}>
      {step.done ? <Ionicons name="checkmark" size={14} color={colors.cardCream} /> : null}
    </View>
  );
  const label = (
    <Text style={[type.body, styles.stepText, step.done && styles.stepTextDone]}>{step.label}</Text>
  );
  if (!onToggle) {
    return (
      <View
        testID={`task-step-${step.id}`}
        accessible
        accessibilityLabel={step.label}
        accessibilityState={{ checked: step.done }}
        style={[styles.step, !first && styles.divider]}
      >
        {box}
        {label}
      </View>
    );
  }
  return (
    <PressFeedback
      testID={`task-step-${step.id}`}
      onPress={() => onToggle(step.id)}
      accessibilityRole="checkbox"
      accessibilityLabel={step.label}
      accessibilityState={{ checked: step.done }}
      {...ring.handlers}
      style={[styles.step, !first && styles.divider, ring.style]}
    >
      {box}
      {label}
    </PressFeedback>
  );
}

/**
 * The task sheet (member reference page 10): an apricot tint chip with the
 * day and time, the task's name in the accent colour, the manager's note, the
 * steps as a checklist, then whatever `footer` brings (Today puts "Something
 * wrong?" and "Mark as done" there; My week can leave it out and pass no
 * `onToggleStep` for a read-only list). Ticking a step is kept by the caller,
 * for as long as the sheet is open; nothing is saved. `title` is also the
 * sheet's heading for screen readers.
 */
export function TaskSheetView({
  visible,
  onClose,
  timeLabel,
  title,
  managerNote,
  steps,
  onToggleStep,
  footer,
  testID = "task-sheet",
}: {
  visible: boolean;
  onClose: () => void;
  timeLabel: string;
  title: string;
  managerNote?: string | null;
  steps: SheetStep[];
  onToggleStep?: (id: string) => void;
  footer?: ReactNode;
  testID?: string;
}) {
  const t = useT();
  const note = managerNote?.trim();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} hideTitle testID={testID}>
      <View style={styles.head}>
        {timeLabel ? (
          <View style={styles.timeChip}>
            <Text style={[type.chip, styles.timeText]}>{timeLabel}</Text>
          </View>
        ) : null}
        <Text
          style={[type.sheetHeading, styles.title]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {title}
        </Text>
        {note ? (
          <Text style={[type.small, styles.note]}>{t("today.fromManager", { note })}</Text>
        ) : null}
      </View>
      {steps.length > 0 ? (
        <View testID="task-steps" style={styles.steps}>
          {steps.map((step, i) => (
            <StepRow key={step.id} step={step} first={i === 0} onToggle={onToggleStep} />
          ))}
        </View>
      ) : null}
      {footer}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { gap: 6, alignItems: "flex-start" },
  timeChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.chip,
    backgroundColor: colors.apricotTint,
  },
  timeText: { color: colors.apricotDeep },
  title: { color: colors.accentWord },
  note: { color: colors.mutedInk },
  steps: { marginTop: 4 },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    paddingVertical: 6,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.neutralTint },
  box: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.mutedInk,
    alignItems: "center",
    justifyContent: "center",
  },
  boxDone: { backgroundColor: colors.headerGreen, borderColor: colors.headerGreen },
  stepText: { flex: 1, color: colors.ink },
  stepTextDone: { color: colors.faint, textDecorationLine: "line-through" },
});
