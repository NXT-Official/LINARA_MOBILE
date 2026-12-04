import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AI_ENABLED } from "@/lib/ai";
import { colors, radii, space, type } from "@/lib/theme";
import {
  NOTE_LIMIT,
  canSaveNote,
  clampNote,
  newestFirst,
  noteAtLimit,
  noteCount,
  noteForServer,
} from "@/lib/notes";
import { noteStamp } from "@/lib/task-label";
import { Card } from "@/components/ui/card";
import { HelpTip } from "@/components/ui/help-tip";
import { PressFeedback, useReducedMotion } from "@/components/ui/press-feedback";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text, TextInput } from "@/components/ui/text";
import { SELECTION_COLOR } from "@/components/ui/text-field";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import {
  createTextNote,
  createVoiceNote,
  deleteNote,
  getMyNotes,
  markNotePromoted,
  updateNote,
  type HelperNote,
} from "@/services/api/notes";
import { createTicket } from "@/services/api/tickets";
import { promoteVoiceTask, transcribeAudio } from "@/services/voice-pipeline";
import { enqueueSyncAction } from "@/services/sqlite-queue";
import { isOffline } from "@/lib/network";
import { useBackToClose } from "@/hooks/use-back-to-close";
import { editFormIsShown } from "@/lib/form-open";
import { useT } from "@/lib/i18n/locale-context";

/** A station name: each household keeps its own list (../LINARA/supabase/add-household-stations.sql). */
type Station = string;

/** Maps a VoiceTaskPromotion's relative date + time back to a concrete ISO instant. */
function computeScheduledStart(targetDateOffset: number, targetTime: string): string {
  const [hours, minutes] = targetTime.split(":").map(Number);
  const scheduled = new Date();
  scheduled.setDate(scheduled.getDate() + targetDateOffset);
  scheduled.setHours(hours, minutes, 0, 0);
  return scheduled.toISOString();
}

/**
 * The note box (member reference page 10): a 12 pt radius input whose border
 * turns header green on focus, then the character count. Text over 500 characters
 * (a paste) is cut at 500 (lib/notes.ts counts an emoji as one).
 */
function NoteInput({
  value,
  onChange,
  label,
  placeholder,
  onFocus,
  autoFocus,
  actions,
  testID,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
  placeholder?: string;
  onFocus?: () => void;
  autoFocus?: boolean;
  /** The buttons on the right of the count's row. */
  actions?: ReactNode;
  testID?: string;
}) {
  const t = useT();
  const [focused, setFocused] = useState(false);
  const full = noteAtLimit(value);
  return (
    <View style={styles.inputWrap}>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={(next) => onChange(clampNote(next))}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        selectionColor={SELECTION_COLOR}
        cursorColor={colors.headerGreen}
        accessibilityLabel={label}
        autoFocus={autoFocus}
        multiline
        style={[
          type.body,
          styles.input,
          { borderColor: focused ? colors.headerGreen : colors.neutralTint },
          focused && styles.inputFocused,
        ]}
      />
      <View style={styles.footer}>
        <Text
          style={[type.small, styles.count, full && styles.countFull]}
          accessibilityLiveRegion={full ? "polite" : "none"}
          testID={testID ? `${testID}-count` : undefined}
        >
          {t("today.notesCount", { n: noteCount(value), max: NOTE_LIMIT })}
        </Text>
        {actions ? <View style={styles.buttons}>{actions}</View> : null}
      </View>
    </View>
  );
}

/**
 * Private Notes (roadmap Story 9 / plan.md Section 3.2; member reference
 * pages 6 and 10). Fully isolated behind `helper_notes_privacy` RLS -- no
 * manager code path can read these rows. Typed and voice notes both land
 * here; "Promote to Board" is what turns one into a real, shared `tickets`
 * row. Voice notes and "Gawing task" both need AI, so they're hidden while it's
 * off (lib/ai.ts). A folding card: icon tile, "Private notes" with its "?" tip,
 * a chevron. Open: the input with its count, Cancel and Save note, then saved
 * notes newest first. No note longer than 500 characters ever goes to the
 * server (lib/notes.ts).
 */
export function PrivateScratchpad({
  helperId,
  householdId,
  userId,
  station,
  onDraftFocus,
}: {
  helperId: string;
  householdId: string;
  userId: string;
  station: Station;
  /** When she starts typing a new note, so the screen can keep its button in view. */
  onDraftFocus?: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const reduced = useReducedMotion();
  // Folded until she opens it, so Today leads with the work (audit 2026-10-29).
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  // Refs as well as the mutations' pending flags: two taps in one frame both see "not pending".
  const adding = useRef(false);
  const saving = useRef(false);

  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      turn.setValue(open ? 1 : 0);
      return;
    }
    const anim = Animated.timing(turn, {
      toValue: open ? 1 : 0,
      duration: 200,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [open, reduced, turn]);

  const notesQuery = useQuery({
    queryKey: ["helper-notes", helperId],
    queryFn: () => getMyNotes(),
    enabled: Boolean(helperId),
  });

  const invalidateNotes = () =>
    queryClient.invalidateQueries({ queryKey: ["helper-notes", helperId] });

  const addTextMutation = useMutation({
    mutationFn: async (text: string) => {
      if (await isOffline()) {
        await enqueueSyncAction("add_text_note", { helperId, text });
        return { queued: true };
      }
      await createTextNote(helperId, text);
      return { queued: false };
    },
    onSuccess: (result, text) => {
      setDraft("");
      if (result.queued) {
        queryClient.setQueryData<HelperNote[]>(["helper-notes", helperId], (old) => [
          { id: `pending-${Date.now()}`, text, done: false, createdAt: new Date().toISOString() },
          ...(old ?? []),
        ]);
      } else {
        invalidateNotes();
      }
    },
    onSettled: () => {
      adding.current = false;
    },
  });

  const addVoiceMutation = useMutation({
    mutationFn: async (localUri: string) => {
      const transcript = await transcribeAudio(localUri);
      await createVoiceNote(helperId, clampNote(transcript));
    },
    onSuccess: invalidateNotes,
  });

  const promoteMutation = useMutation({
    mutationFn: async (note: HelperNote) => {
      const promotion = await promoteVoiceTask(note.text, station);
      const scheduledStart = computeScheduledStart(
        promotion.targetDateOffset,
        promotion.targetTime,
      );
      const titles = promotion.subtasks.length > 0 ? promotion.subtasks : [promotion.cleanTitle];

      for (const title of titles) {
        await createTicket({
          householdId,
          helperId,
          createdBy: userId,
          title,
          notes: promotion.note,
          scheduledStart,
        });
      }

      await markNotePromoted(note.id);
    },
    onMutate: (note: HelperNote) => setPromotingId(note.id),
    onSettled: () => {
      setPromotingId(null);
      invalidateNotes();
      queryClient.invalidateQueries({ queryKey: ["focus-task", helperId] });
    },
  });

  const saveEditMutation = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => updateNote(id, text),
    onSuccess: () => {
      setEditingId(null);
      invalidateNotes();
    },
    onSettled: () => {
      saving.current = false;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNote(id),
    onSuccess: invalidateNotes,
  });

  const confirmDelete = (note: HelperNote) =>
    Alert.alert(
      t("today.burahinAngTala2"),
      t("today.hindiNaItoMaibabalik"),
      [
        { text: t("today.huwagNa"), style: "cancel" },
        {
          text: t("today.burahin"),
          style: "destructive",
          onPress: () => deleteMutation.mutate(note.id),
        },
      ],
      // Android Back closes it like "Never mind" (QA F-LM-006).
      { cancelable: true },
    );

  const handleReleaseRecord = async () => {
    const uri = await stopRecording();
    if (uri) {
      addVoiceMutation.mutate(uri);
    }
  };

  const submitDraft = () => {
    if (adding.current || !canSaveNote(draft)) return;
    adding.current = true;
    addTextMutation.mutate(noteForServer(draft));
  };
  const submitEdit = (id: string) => {
    if (saving.current || !canSaveNote(editText)) return;
    saving.current = true;
    saveEditMutation.mutate({ id, text: noteForServer(editText) });
  };

  const activeNotes = newestFirst((notesQuery.data ?? []).filter((note) => !note.done));
  // The edit form is rendered only while the scratchpad is open and the note is
  // still listed; not while its save is in flight.
  useBackToClose(
    open && editFormIsShown(editingId, activeNotes),
    () => setEditingId(null),
    saveEditMutation.isPending,
  );

  const title =
    activeNotes.length > 0
      ? t("today.notesTitleCount", { count: activeNotes.length })
      : t("today.notesTitle");
  const toggle = () => setOpen((o) => !o);

  return (
    <Card testID="notes-card" style={styles.card}>
      <View style={styles.header}>
        <PressFeedback
          testID="notes-toggle"
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityState={{ expanded: open }}
          style={styles.headerMain}
        >
          <View style={styles.tile} importantForAccessibility="no-hide-descendants">
            <Ionicons name="reader-outline" size={16} color={colors.headerGreen} />
          </View>
          <Text testID="notes-title" style={[type.cardTitle, styles.title]}>
            {title}
          </Text>
        </PressFeedback>
        <HelpTip
          kind="question"
          label={t("shell.tipLabel", { title: t("today.notesTitle") })}
          title={t("today.notesTitle")}
          body={t("today.notesTipBody")}
          testID="notes-help"
        />
        <PressFeedback
          onPress={toggle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.headerChevron}
        >
          <Animated.View
            style={{
              transform: [
                {
                  rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }),
                },
              ],
            }}
          >
            <Ionicons name="chevron-down" size={18} color={colors.mutedInk} />
          </Animated.View>
        </PressFeedback>
      </View>

      {open ? (
        <View style={styles.body}>
          <NoteInput
            testID="notes-input"
            value={draft}
            onChange={setDraft}
            label={t("today.bagongTala")}
            placeholder={t("today.isulatAngGustongTandaan")}
            onFocus={onDraftFocus}
            actions={
              <>
                <PrimaryButton
                  testID="notes-cancel"
                  label={t("today.cancel")}
                  variant="secondary"
                  size="compact"
                  disabled={draft.length === 0 || addTextMutation.isPending}
                  onPress={() => setDraft("")}
                />
                <PrimaryButton
                  testID="notes-save"
                  label={t("today.saveNote")}
                  size="compact"
                  loading={addTextMutation.isPending}
                  disabled={!canSaveNote(draft)}
                  onPress={submitDraft}
                />
                {AI_ENABLED && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("today.pindutinNangMatagalParaMag")}
                    accessibilityState={{ busy: isRecording || addVoiceMutation.isPending }}
                    onPressIn={() => startRecording().catch(() => {})}
                    onPressOut={handleReleaseRecord}
                    style={[styles.recordButton, isRecording && styles.recordButtonActive]}
                  >
                    {addVoiceMutation.isPending ? (
                      <ActivityIndicator color={colors.cardCream} />
                    ) : (
                      <Ionicons
                        name={isRecording ? "mic" : "mic-outline"}
                        size={22}
                        color={isRecording ? colors.ink : colors.cardCream}
                      />
                    )}
                  </Pressable>
                )}
              </>
            }
          />
          {addTextMutation.isError ? (
            <Text style={[type.small, styles.error]} accessibilityLiveRegion="polite">
              {t("today.hindiNaSaveSubukanUlit")}
            </Text>
          ) : null}
          {AI_ENABLED && (
            <Text style={[type.small, styles.hint]}>{t("today.hawakanAngMicParaMag")}</Text>
          )}

          {notesQuery.isLoading ? (
            <ActivityIndicator color={colors.headerGreen} />
          ) : activeNotes.length > 0 ? (
            <View>
              {activeNotes.map((note) => (
                <View key={note.id} style={styles.noteRow}>
                  {editingId === note.id ? (
                    <>
                      <NoteInput
                        testID="notes-edit-input"
                        value={editText}
                        onChange={setEditText}
                        label={t("today.ayusinAngTala")}
                        autoFocus
                        actions={
                          <>
                            <PrimaryButton
                              label={t("today.cancel")}
                              variant="secondary"
                              size="compact"
                              disabled={saveEditMutation.isPending}
                              onPress={() => setEditingId(null)}
                            />
                            <PrimaryButton
                              testID="notes-edit-save"
                              label={t("today.iSave")}
                              size="compact"
                              loading={saveEditMutation.isPending}
                              disabled={!canSaveNote(editText)}
                              onPress={() => submitEdit(note.id)}
                            />
                          </>
                        }
                      />
                      {saveEditMutation.isError ? (
                        <Text style={[type.small, styles.error]} accessibilityLiveRegion="polite">
                          {t("today.hindiNaSaveSubukanUlit")}
                        </Text>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <View style={styles.noteTop}>
                        <Text style={[type.smallest, styles.stamp]}>
                          {noteStamp(note.createdAt)}
                        </Text>
                        {/* A note still waiting to sync has no row to change yet. */}
                        {note.id.startsWith("pending-") ? null : (
                          <View style={styles.iconActions}>
                            <Pressable
                              onPress={() => {
                                saveEditMutation.reset();
                                setEditText(clampNote(note.text));
                                setEditingId(note.id);
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={t("today.ayusinAngTala")}
                              hitSlop={12}
                              style={styles.iconButton}
                            >
                              <Ionicons name="create-outline" size={18} color={colors.mutedInk} />
                            </Pressable>
                            <Pressable
                              onPress={() => confirmDelete(note)}
                              accessibilityRole="button"
                              accessibilityLabel={t("today.burahinAngTala")}
                              hitSlop={12}
                              style={styles.iconButton}
                            >
                              {deleteMutation.isPending && deleteMutation.variables === note.id ? (
                                <ActivityIndicator size="small" color={colors.apricotDeep} />
                              ) : (
                                <Ionicons
                                  name="trash-outline"
                                  size={18}
                                  color={colors.apricotDeep}
                                />
                              )}
                            </Pressable>
                          </View>
                        )}
                      </View>
                      <Text style={[type.body, styles.noteText]}>{note.text}</Text>
                      {AI_ENABLED ? (
                        <Pressable
                          accessibilityRole="button"
                          hitSlop={8}
                          onPress={() => promoteMutation.mutate(note)}
                          disabled={promotingId === note.id}
                          style={styles.promoteButton}
                        >
                          {promotingId === note.id ? (
                            <ActivityIndicator size="small" color={colors.headerGreen} />
                          ) : (
                            <>
                              <Ionicons
                                name="arrow-up-circle-outline"
                                size={16}
                                color={colors.headerGreen}
                              />
                              <Text style={[type.chip, styles.promoteText]}>
                                {t("today.gawingTask")}
                              </Text>
                            </>
                          )}
                        </Pressable>
                      ) : null}
                    </>
                  )}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, overflow: "hidden" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingLeft: space.cardPadding + 2,
  },
  headerMain: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: space.cardPadding,
  },
  headerChevron: {
    flex: 1,
    minHeight: 56,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingRight: space.cardPadding + 2,
  },
  tile: {
    width: 32,
    height: 32,
    borderRadius: radii.button - 2,
    backgroundColor: colors.sageTint,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { flexShrink: 1, color: colors.ink },
  body: {
    gap: 10,
    paddingHorizontal: space.cardPadding + 2,
    paddingBottom: space.cardPadding + 2,
  },
  inputWrap: { gap: 6 },
  input: {
    minHeight: 48,
    maxHeight: 160,
    paddingHorizontal: 14,
    paddingVertical: 12,
    textAlignVertical: "top",
    color: colors.ink,
    backgroundColor: colors.sand,
    borderWidth: 1.5,
    borderRadius: radii.input,
  },
  inputFocused: { backgroundColor: colors.cardCream },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  count: { color: colors.mutedInk, flexShrink: 1 },
  countFull: { color: colors.apricotDeep },
  buttons: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  error: { color: colors.apricotDeep },
  hint: { color: colors.mutedInk, textAlign: "center" },
  noteRow: {
    gap: 4,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.neutralTint,
  },
  noteTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  stamp: { color: colors.mutedInk, flexShrink: 1 },
  noteText: { color: colors.ink },
  iconActions: { flexDirection: "row", gap: 6 },
  iconButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  promoteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    alignSelf: "flex-start",
  },
  promoteText: { color: colors.headerGreen },
  recordButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.headerGreen,
  },
  recordButtonActive: { backgroundColor: colors.apricot },
});
