import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, space, type } from "@/lib/theme";
import { countdownKey, daysLeft } from "@/lib/task-photos";
import { signTicketPhoto, type TicketPhoto } from "@/services/api/ticket-photos";
import { PrimaryButton } from "@/components/ui/primary-button";
import { PressFeedback, useReducedMotion } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";
import { useT, type Translate } from "@/lib/i18n/locale-context";

/** The full countdown line ("Deleted in 3 days. Save it to keep it."). */
export function countdownLine(
  t: Translate,
  photo: Pick<TicketPhoto, "createdAt" | "expiresAt">,
  nowMs: number,
): string {
  const left = daysLeft(photo.createdAt, nowMs, photo.expiresAt);
  const kind = countdownKey(left);
  if (kind === "today") return t("taskPhotos.deletedToday");
  if (kind === "tomorrow") return t("taskPhotos.deletedTomorrow");
  return t("taskPhotos.deletedIn", { count: left });
}

/**
 * One photo, full screen. Her phone's Back button closes it (`onRequestClose`).
 * The big copy is signed when it opens, so it is always a fresh 15-minute
 * link. Save hands it to the share sheet; Delete (her own photos only, set by
 * `canDelete`) asks first. Opening and closing is a fade, and none at all
 * when the phone's Reduce Motion is on.
 */
export function TaskPhotoViewer({
  photo,
  who,
  canDelete,
  now,
  saving,
  deleting,
  error,
  onClose,
  onSave,
  onDelete,
}: {
  photo: TicketPhoto;
  who: string;
  canDelete: boolean;
  /** The clock for the countdown, from the parent so render stays pure. */
  now: number;
  saving: boolean;
  deleting: boolean;
  error: string | null;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const closeRing = useFocusRing(true);
  // The answer for one path; a different photo reads as loading until its own answer lands.
  const [signed, setSigned] = useState<{ path: string; url: string | null } | null>(null);
  const mine = signed?.path === photo.path ? signed : null;
  const url = mine?.url ?? null;
  const failed = mine !== null && mine.url === null;
  const [confirming, setConfirming] = useState(false);
  const busy = saving || deleting;

  useEffect(() => {
    let alive = true;
    signTicketPhoto(photo.path)
      .then((link) => {
        if (alive) setSigned({ path: photo.path, url: link });
      })
      .catch(() => {
        if (alive) setSigned({ path: photo.path, url: null });
      });
    return () => {
      alive = false;
    };
  }, [photo.path]);

  // Back steps out of the confirm first, then closes. Nothing closes mid-delete or mid-save.
  const back = () => {
    if (busy) return;
    if (confirming) return setConfirming(false);
    onClose();
  };

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={back}
    >
      <View
        testID="task-photo-viewer"
        accessibilityViewIsModal
        style={[
          styles.root,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + space.screenSide },
        ]}
      >
        <View style={styles.top}>
          <PressFeedback
            testID="task-photo-close"
            onPress={back}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={t("taskPhotos.close")}
            accessibilityState={{ disabled: busy }}
            {...closeRing.handlers}
            style={[styles.close, busy && styles.closeOff, closeRing.style]}
          >
            <Ionicons name="close" size={26} color={colors.cardCream} />
          </PressFeedback>
        </View>

        <View style={styles.stage} accessibilityLabel={t("taskPhotos.viewer")}>
          {url && !failed ? (
            <Image
              source={{ uri: url }}
              style={styles.image}
              resizeMode="contain"
              onError={() => setSigned({ path: photo.path, url: null })}
              accessibilityIgnoresInvertColors
            />
          ) : failed ? null : (
            <ActivityIndicator color={colors.cardCream} />
          )}
        </View>

        <View style={styles.bottom}>
          <Text style={[type.small, styles.light]}>{who}</Text>
          <Text style={[type.item, styles.light]}>{countdownLine(t, photo, now)}</Text>
          {failed ? <Text style={[type.small, styles.problem]}>{t("taskPhotos.gone")}</Text> : null}
          {error ? (
            <Text testID="task-photo-viewer-error" style={[type.small, styles.problem]}>
              {error}
            </Text>
          ) : null}

          {confirming ? (
            <View style={styles.confirm}>
              <Text style={[type.cardTitle, styles.light]}>{t("taskPhotos.deleteTitle")}</Text>
              <Text style={[type.small, styles.light]}>{t("taskPhotos.deleteBody")}</Text>
              <View style={styles.actions}>
                <PrimaryButton
                  testID="task-photo-delete-confirm"
                  label={t("taskPhotos.deleteConfirm")}
                  variant="danger"
                  size="compact"
                  loading={deleting}
                  onPress={() => {
                    if (!busy) onDelete();
                  }}
                />
                <PrimaryButton
                  label={t("today.huwagNa")}
                  variant="secondary"
                  size="compact"
                  disabled={busy}
                  onPress={() => setConfirming(false)}
                />
              </View>
            </View>
          ) : (
            <View style={styles.actions}>
              <PrimaryButton
                testID="task-photo-save"
                label={t("taskPhotos.save")}
                variant="secondary"
                size="compact"
                loading={saving}
                disabled={failed || busy}
                onPress={() => {
                  if (!busy) onSave();
                }}
              />
              {canDelete ? (
                <PrimaryButton
                  testID="task-photo-delete"
                  label={t("taskPhotos.delete")}
                  variant="danger"
                  size="compact"
                  disabled={busy}
                  onPress={() => setConfirming(true)}
                />
              ) : null}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "rgba(30,43,32,0.96)", paddingHorizontal: space.screenSide },
  top: { alignItems: "flex-end" },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  closeOff: { opacity: 0.5 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  image: { width: "100%", height: "100%" },
  bottom: { gap: 6, paddingTop: 12 },
  light: { color: colors.cardCream },
  problem: { color: colors.apricot },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 6 },
  confirm: { gap: 6 },
});
