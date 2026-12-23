import { useState, type ReactNode } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import * as ImagePicker from "expo-image-picker";

import { colors, radii, type } from "@/lib/theme";
import { stepsOf, toggleStep, withDone } from "@/lib/task-steps";
import { taskSheetLabel } from "@/lib/task-label";
import type { FocusTask } from "@/services/api/tickets";
import { PrimaryButton } from "@/components/ui/primary-button";
import { TextField } from "@/components/ui/text-field";
import { Text } from "@/components/ui/text";
import { EditTaskForm, type TaskEdit } from "@/components/features/today/edit-task-form";
import { TaskSheetView } from "@/components/features/today/task-sheet";
import { TaskPhotos } from "@/components/features/today/task-photos";
import { useTaskPhotoRule } from "@/hooks/use-task-photos";
import { useT } from "@/lib/i18n/locale-context";
import type { MessageKey } from "@/lib/i18n/instance";

/** What the sheet needs of a task: a focus task, or a row of today's list (no standard on those). */
export type SheetTask = Omit<FocusTask, "sop" | "createdById" | "createdByName" | "afterHours"> &
  Partial<Pick<FocusTask, "sop" | "createdById" | "createdByName" | "afterHours">>;

/** One tap for the usual reasons; anything else she can type. */
const CANT_NOW_REASONS = [
  "cantNow.missingSupplies",
  "cantNow.needExplanation",
  "cantNow.otherWork",
] as const;

/**
 * The task sheet on Today: the shared TaskSheetView with her actions in its
 * footer. Start comes first for a task not started; then "Mark as done" (with
 * an optional photo of the finished work, the "plated dish" her manager's Pass
 * shows). "Something wrong?" puts it on hold with her reason (concept doc §8:
 * saying "not now" is what separates a colleague from a subordinate). "Change
 * the time or note" lets her fix her own task (O31). The state here (ticked
 * steps, photo, the open question) belongs to this open sheet: the parent
 * gives it a fresh `key` per task. Ticked steps are not saved anywhere.
 */
export function TodayTaskSheet({
  task,
  visible,
  onClose,
  myUserId,
  onStart,
  onComplete,
  onCantNow,
  onEdit,
  isStarting,
  isCompleting,
  isHolding,
  isEditing,
  editError,
  updates,
}: {
  task: SheetTask | null;
  visible: boolean;
  onClose: () => void;
  myUserId: string;
  onStart: () => void;
  /** `photoUri` is a local capture to attach, or null to finish without one. */
  onComplete: (photoUri: string | null) => void;
  onCantNow: (reason: string) => void;
  /** Resolves once saved, so the form can close; rejects on failure. */
  onEdit: (edit: TaskEdit) => Promise<unknown>;
  isStarting: boolean;
  isCompleting: boolean;
  isHolding: boolean;
  isEditing: boolean;
  editError: string | null;
  /** The task's updates thread, under the actions. */
  updates?: ReactNode;
}) {
  const t = useT();
  const photoRule = useTaskPhotoRule(task?.id ?? null, visible);
  // On a plan with no photos the finished-work photo isn't offered (the server
  // would leave it off anyway); until the plan answers it isn't shown.
  const photosOn = (photoRule?.perTask ?? 0) > 0;
  // The last task stays drawn while the sheet slides away (a finished task has left the lists).
  const [held, setHeld] = useState<SheetTask | null>(task);
  if (task && task !== held) setHeld(task);
  const shown = task ?? held;

  const [doneSteps, setDoneSteps] = useState<string[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [askingWhy, setAskingWhy] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [editing, setEditing] = useState(false);

  if (!shown) return null;

  const reason = typed.trim() || (picked ? t(picked as MessageKey) : null);
  const open =
    shown.status === "todo" || shown.status === "in_progress" || shown.status === "blocked";
  const busy = isHolding || isEditing || isCompleting;
  const steps = withDone(stepsOf(shown.sop), doneSteps);

  const takePhoto = async () => {
    setPhotoError(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setPhotoError(t("today.kailanganNgCameraAccessPara"));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: "images", quality: 0.9 });
    if (!result.canceled && result.assets?.[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const closeAsk = () => {
    setAskingWhy(false);
    setPicked(null);
    setTyped("");
  };
  // Back and the scrim step out of the open question or edit form first, then close the sheet.
  // Nothing closes while a save is in flight, so its result lands where she can see it.
  // Closing for good forgets the ticks and the photo: they belong to this open sheet.
  const finish = () => {
    setDoneSteps([]);
    setPhotoUri(null);
    setPhotoError(null);
    closeAsk();
    setEditing(false);
    onClose();
  };
  const handleClose = () => {
    if (busy) return;
    if (askingWhy) return closeAsk();
    if (editing) return setEditing(false);
    finish();
  };

  const from =
    shown.createdById && shown.createdById === myUserId
      ? t("today.ikawAngNagdagdagNito")
      : shown.createdByName
        ? t("today.fromName", { name: shown.createdByName })
        : null;

  const footer = (
    <View style={styles.footer}>
      {from ? <Text style={[type.small, styles.from]}>{from}</Text> : null}

      {shown.status === "blocked" ? (
        <View style={styles.holdNote}>
          {shown.blockReason ? (
            <Text style={[type.item, styles.holdReason]}>“{shown.blockReason}”</Text>
          ) : null}
          <Text style={[type.small, styles.muted]}>{t("today.nakikitaNaItoNgManager")}</Text>
        </View>
      ) : null}

      {shown.status === "in_progress" && !askingWhy && !editing && (photosOn || photoUri) ? (
        <View style={styles.photoBlock}>
          {photoUri ? (
            <View style={styles.photoRow}>
              <Image
                source={{ uri: photoUri }}
                style={styles.photo}
                accessibilityLabel={t("today.litratoNgNatapos")}
              />
              <Pressable
                onPress={() => setPhotoUri(null)}
                accessibilityRole="button"
                style={styles.link}
              >
                <Text style={[type.button, styles.linkText]}>{t("today.alisinAngLitrato")}</Text>
              </Pressable>
            </View>
          ) : (
            <PrimaryButton
              testID="task-photo"
              label={t("today.ipakitaAngNataposMoKung")}
              variant="secondary"
              size="compact"
              onPress={takePhoto}
            />
          )}
          {photoError ? <Text style={[type.small, styles.error]}>{photoError}</Text> : null}
        </View>
      ) : null}

      {askingWhy ? (
        <View style={styles.ask}>
          <Text style={[type.cardTitle, styles.askTitle]}>{t("today.bakitHindiNgayon")}</Text>
          <View style={styles.reasons}>
            {CANT_NOW_REASONS.map((r) => {
              const selected = picked === r && !typed.trim();
              return (
                <Pressable
                  key={r}
                  onPress={() => {
                    setPicked(r);
                    setTyped("");
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.reason, selected && styles.reasonSelected]}
                >
                  <Text style={[type.button, styles.reasonText, selected && styles.reasonTextOn]}>
                    {t(r)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label={t("today.oIsulatDito")}
            value={typed}
            onChangeText={setTyped}
            placeholder={t("today.halWalaPangSabonPanlaba")}
            maxLength={200}
          />
          <PrimaryButton
            testID="task-hold-send"
            label={t("today.ipaalamSaManager")}
            loading={isHolding}
            disabled={!reason}
            onPress={() => {
              if (!reason || isHolding) return;
              onCantNow(reason);
              finish();
            }}
          />
          <PrimaryButton label={t("today.huwagNa")} variant="quiet" onPress={closeAsk} />
        </View>
      ) : editing ? (
        <EditTaskForm
          scheduledStart={shown.scheduledStart}
          notes={shown.notes}
          saving={isEditing}
          error={editError}
          onSave={(edit) => {
            if (isEditing) return;
            onEdit(edit)
              .then(() => setEditing(false))
              .catch(() => {
                // The error shows in the form; she can try again.
              });
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          {shown.status === "todo" || shown.status === "in_progress" ? (
            <View style={styles.actions}>
              <PrimaryButton
                testID="task-wrong"
                label={t("today.somethingWrong")}
                variant="off"
                size="compact"
                onPress={() => setAskingWhy(true)}
              />
              {shown.status === "todo" ? (
                <PrimaryButton
                  testID="task-start"
                  label={t("today.simulan")}
                  size="compact"
                  loading={isStarting}
                  onPress={() => {
                    if (!isStarting) onStart();
                  }}
                />
              ) : (
                <PrimaryButton
                  testID="task-done"
                  label={photoUri ? t("today.taposNaKasamaAngLitrato") : t("today.markAsDone")}
                  size="compact"
                  loading={isCompleting}
                  onPress={() => {
                    if (isCompleting) return;
                    onComplete(photoUri);
                    finish();
                  }}
                />
              )}
            </View>
          ) : null}
          {open ? (
            <Pressable
              testID="task-edit"
              onPress={() => setEditing(true)}
              accessibilityRole="button"
              style={styles.link}
            >
              <Text style={[type.button, styles.linkText]}>{t("today.ayusinAngOrasONote")}</Text>
            </Pressable>
          ) : null}
        </>
      )}

      {shown.householdId ? (
        <TaskPhotos
          ticketId={shown.id}
          householdId={shown.householdId}
          myUserId={myUserId}
          canAdd
        />
      ) : null}

      {updates}
    </View>
  );

  return (
    <TaskSheetView
      visible={visible}
      onClose={handleClose}
      timeLabel={taskSheetLabel(shown.scheduledStart, shown.durationMinutes)}
      title={shown.title}
      managerNote={shown.notes}
      steps={steps}
      onToggleStep={(id) => setDoneSteps((d) => toggleStep(d, id))}
      footer={footer}
    />
  );
}

const styles = StyleSheet.create({
  footer: { gap: 12, marginTop: 4 },
  from: { color: colors.mutedInk },
  muted: { color: colors.mutedInk },
  holdNote: { gap: 4 },
  holdReason: { color: colors.ink, fontStyle: "italic" },
  photoBlock: { gap: 6 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  photo: { width: 72, height: 72, borderRadius: radii.button, backgroundColor: colors.sand },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  linkText: { color: colors.headerGreen, textDecorationLine: "underline" },
  error: { color: colors.apricotDeep },
  ask: { gap: 10 },
  askTitle: { color: colors.ink },
  reasons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  reason: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.neutralTint,
    backgroundColor: colors.sand,
  },
  reasonSelected: { backgroundColor: colors.headerGreen, borderColor: colors.headerGreen },
  reasonText: { color: colors.ink },
  reasonTextOn: { color: colors.cardCream },
});
