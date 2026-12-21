import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNetInfo } from "@react-native-community/netinfo";
import * as ImagePicker from "expo-image-picker";

import { colors, radii, type } from "@/lib/theme";
import {
  DEFAULT_PHOTO_RULE,
  addBlockReason,
  countdownKey,
  daysLeft,
  type AddBlock,
} from "@/lib/task-photos";
import { isOffline } from "@/lib/network";
import { useTaskPhotos } from "@/hooks/use-task-photos";
import { TicketPhotoError, type TicketPhoto } from "@/services/api/ticket-photos";
import { shareTicketPhoto } from "@/services/ticket-photo-share";
import { PressFeedback } from "@/components/ui/press-feedback";
import { PrimaryButton } from "@/components/ui/primary-button";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { TaskPhotoViewer } from "@/components/features/today/task-photo-viewer";
import { useT, type Translate } from "@/lib/i18n/locale-context";

const TILE = 72;

/** The short countdown under a thumbnail ("3 days left", "Last day"). */
function shortCountdown(t: Translate, photo: TicketPhoto, nowMs: number): string {
  const left = daysLeft(photo.createdAt, nowMs, photo.expiresAt);
  const kind = countdownKey(left);
  if (kind === "today") return t("taskPhotos.shortToday");
  if (kind === "tomorrow") return t("taskPhotos.shortTomorrow");
  return t("taskPhotos.shortMany", { count: left });
}

function Thumb({
  photo,
  index,
  total,
  who,
  now,
  onOpen,
}: {
  photo: TicketPhoto;
  index: number;
  total: number;
  who: string;
  now: number;
  onOpen: () => void;
}) {
  const t = useT();
  const ring = useFocusRing();
  const days = daysLeft(photo.createdAt, now, photo.expiresAt);
  const soon = days <= 1;
  const label = t("taskPhotos.thumbLabel", {
    index: index + 1,
    total,
    who,
    countdown: shortCountdown(t, photo, now),
  });
  return (
    <PressFeedback
      testID={`task-photo-thumb-${index}`}
      onPress={onOpen}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      {...ring.handlers}
      style={[styles.cell, ring.style]}
    >
      <Image
        source={{ uri: photo.thumbUrl }}
        style={styles.thumb}
        accessibilityIgnoresInvertColors
      />
      <Text numberOfLines={1} style={[type.smallest, styles.who]}>
        {who}
      </Text>
      <Text numberOfLines={2} style={[type.chipSmall, soon ? styles.soon : styles.left]}>
        {shortCountdown(t, photo, now)}
      </Text>
    </PressFeedback>
  );
}

function AddTile({
  label,
  disabled,
  open,
  onPress,
}: {
  label: string;
  disabled: boolean;
  open: boolean;
  onPress: () => void;
}) {
  const ring = useFocusRing();
  return (
    <PressFeedback
      testID="task-photo-add"
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, expanded: open }}
      {...ring.handlers}
      style={[styles.cell, disabled && styles.cellOff, ring.style]}
    >
      <View style={[styles.addBox, open && styles.addBoxOpen]}>
        <Ionicons name="add" size={26} color={disabled ? colors.faint : colors.headerGreen} />
      </View>
      <Text numberOfLines={2} style={[type.chipSmall, styles.addLabel]}>
        {label}
      </Text>
    </PressFeedback>
  );
}

/**
 * A task's photos (documentation/specs/task-photos-contract.md).
 * Everyone who can see the task sees every photo: hers, the manager's and the
 * finished-work photo. Tap one to open it full screen, where she can save it
 * through the share sheet. The member the task is assigned to can add as many
 * as the household's plan allows (camera, or the phone's own photo picker: it needs no storage
 * permission) and delete her own. `canAdd` is false on My week, which only
 * views and saves. One fixed line says how long; each photo counts down.
 * On a plan with no photos there is nothing to add: only photos already there
 * show, and with none the whole section stays away (the plan is her manager's
 * business, not hers). The same when the server has no photos table yet.
 */
export function TaskPhotos({
  ticketId,
  householdId,
  myUserId,
  canAdd: mayAdd,
}: {
  ticketId: string;
  /** The TASK's household: its photos go in that house's folder. */
  householdId: string;
  myUserId: string;
  canAdd: boolean;
}) {
  const t = useT();
  const photosApi = useTaskPhotos(ticketId, householdId);
  const { photos, available, loading, loadFailed, adding, removing } = photosApi;
  const { perTask, keepDays } = photosApi.rule ?? DEFAULT_PHOTO_RULE;
  // Not until the plan's answer, so an add tile never shows and then goes.
  const canAdd = mayAdd && photosApi.rule !== null && perTask > 0;
  const net = useNetInfo();
  const online = net.isConnected !== false && net.isInternetReachable !== false;

  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // The countdown clock: read once, then once a minute, so render itself stays pure.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  // A ref, so a second tap while the camera or picker is still opening is ignored at once.
  const picking = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const addedCount = photos.filter((p) => p.source === "added").length;
  const block: AddBlock | null = addBlockReason({
    online,
    addedCount,
    busy: adding || removing,
    max: perTask,
  });
  const viewing = viewingId ? (photos.find((p) => p.id === viewingId) ?? null) : null;

  // A photo she is looking at can be removed by the purge or a manager meanwhile:
  // the viewer closes (nothing to show) and the line below says why.
  const vanished = viewingId !== null && !loading && viewing === null && !removing;

  if (!available) return null;
  if (!canAdd && !loading && !loadFailed && photos.length === 0) return null;

  const whoOf = (p: TicketPhoto) =>
    p.uploadedBy && p.uploadedBy === myUserId
      ? t("taskPhotos.you")
      : p.uploaderName?.trim() || t("taskPhotos.manager");

  const add = async (source: "camera" | "library") => {
    if (picking.current || adding) return;
    picking.current = true;
    setError(null);
    try {
      // Fresh check, not the last render's: the signal can drop right as she taps.
      if (await isOffline()) {
        setError(t("serviceError.offline"));
        return;
      }
      let uri: string | undefined;
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError(t("today.kailanganNgCameraAccessPara"));
          return;
        }
        const result = await ImagePicker.launchCameraAsync({ mediaTypes: "images", quality: 0.9 });
        if (!result.canceled) uri = result.assets?.[0]?.uri;
      } else {
        // Android's own photo picker: no storage permission is asked or needed.
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: "images",
          quality: 0.9,
          allowsMultipleSelection: false,
        });
        if (!result.canceled) uri = result.assets?.[0]?.uri;
      }
      if (!uri) return;
      setChoosing(false);
      try {
        await photosApi.add.mutateAsync(uri);
      } catch (err) {
        if (!mounted.current) return;
        setError(
          err instanceof TicketPhotoError && err.refusal === "limit"
            ? t("taskPhotos.limit", { max: perTask })
            : err instanceof TicketPhotoError && err.refusal === "plan"
              ? t("taskPhotos.plan")
              : t("taskPhotos.uploadFailed"),
        );
      }
    } catch {
      if (mounted.current) setError(t("taskPhotos.uploadFailed"));
    } finally {
      picking.current = false;
    }
  };

  const save = async (photo: TicketPhoto) => {
    if (saving) return;
    setSaving(true);
    setViewerError(null);
    try {
      await shareTicketPhoto(photo.path);
    } catch {
      if (mounted.current) setViewerError(t("taskPhotos.saveFailed"));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  const del = async (photo: TicketPhoto) => {
    setViewerError(null);
    try {
      const outcome = await photosApi.remove.mutateAsync(photo);
      if (!mounted.current) return;
      setViewingId(null);
      if (outcome === "gone") setError(t("taskPhotos.gone"));
    } catch {
      if (mounted.current) setViewerError(t("taskPhotos.deleteFailed"));
    }
  };

  const blockLine =
    block === "offline"
      ? t("serviceError.offline")
      : block === "limit" && canAdd
        ? t("taskPhotos.limit", { max: perTask })
        : null;
  const shownError = error ?? (vanished ? t("taskPhotos.gone") : null) ?? blockLine;

  return (
    <View testID="task-photos" style={styles.wrap}>
      <View style={styles.head}>
        <Text style={[type.cardTitle, styles.title]}>{t("taskPhotos.title")}</Text>
        {perTask > 0 && photosApi.rule ? (
          <Text testID="task-photo-count" style={[type.small, styles.muted]}>
            {t("taskPhotos.count", { count: addedCount, max: perTask })}
          </Text>
        ) : null}
      </View>

      <View style={styles.row}>
        {canAdd ? (
          <AddTile
            label={t("taskPhotos.add")}
            disabled={block !== null}
            open={choosing}
            onPress={() => setChoosing((v) => !v)}
          />
        ) : null}
        {adding ? (
          <View
            testID="task-photo-uploading"
            style={styles.cell}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t("taskPhotos.uploading")}
          >
            <View style={[styles.thumb, styles.pending]}>
              <ActivityIndicator color={colors.headerGreen} />
            </View>
          </View>
        ) : null}
        {loading && photos.length === 0
          ? [0, 1].map((i) => (
              <View key={i} style={styles.cell}>
                <View style={[styles.thumb, styles.pending]} />
              </View>
            ))
          : null}
        {photos.map((photo, i) => (
          <Thumb
            key={photo.id}
            photo={photo}
            index={i}
            total={photos.length}
            who={whoOf(photo)}
            now={now}
            onOpen={() => {
              setViewerError(null);
              setViewingId(photo.id);
            }}
          />
        ))}
      </View>

      {canAdd && choosing && block !== "offline" && block !== "limit" ? (
        <View style={styles.choices}>
          <PrimaryButton
            testID="task-photo-take"
            label={t("taskPhotos.take")}
            variant="secondary"
            size="compact"
            disabled={adding}
            onPress={() => void add("camera")}
          />
          <PrimaryButton
            testID="task-photo-pick"
            label={t("taskPhotos.pick")}
            variant="secondary"
            size="compact"
            disabled={adding}
            onPress={() => void add("library")}
          />
        </View>
      ) : null}

      {canAdd ? (
        <Text style={[type.small, styles.muted]}>
          {t("taskPhotos.keptLine", { days: keepDays })}
        </Text>
      ) : null}
      {loadFailed ? (
        <Text testID="task-photo-load-error" style={[type.small, styles.muted]}>
          {t("taskPhotos.loadFailed")}
        </Text>
      ) : null}
      {shownError ? (
        <Text testID="task-photo-error" style={[type.small, styles.error]}>
          {shownError}
        </Text>
      ) : null}

      {viewing ? (
        <TaskPhotoViewer
          photo={viewing}
          who={whoOf(viewing)}
          now={now}
          canDelete={Boolean(viewing.uploadedBy) && viewing.uploadedBy === myUserId && canAdd}
          saving={saving}
          deleting={removing}
          error={viewerError}
          onClose={() => setViewingId(null)}
          onSave={() => void save(viewing)}
          onDelete={() => void del(viewing)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  title: { color: colors.ink },
  muted: { color: colors.mutedInk },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "flex-start" },
  cell: { width: TILE, gap: 2 },
  cellOff: { opacity: 0.5 },
  thumb: { width: TILE, height: TILE, borderRadius: radii.button, backgroundColor: colors.sand },
  pending: { alignItems: "center", justifyContent: "center", backgroundColor: colors.greyChip },
  addBox: {
    width: TILE,
    height: TILE,
    borderRadius: radii.button,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.headerGreen,
    backgroundColor: colors.sand,
    alignItems: "center",
    justifyContent: "center",
  },
  addBoxOpen: { backgroundColor: colors.sageTint },
  addLabel: { color: colors.headerGreen },
  who: { color: colors.mutedInk },
  left: { color: colors.mutedInk },
  soon: { color: colors.apricotDeep },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  error: { color: colors.apricotDeep },
});
