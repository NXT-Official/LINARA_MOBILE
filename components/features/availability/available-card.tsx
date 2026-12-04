import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";

import {
  availabilityLineKey,
  availabilitySwitch,
  availabilityTap,
  shownSwitchValue,
  type RosaAvailabilityStatus,
} from "@/lib/availability";
import { formatClockTime } from "@/lib/format";
import { colors, fonts, type } from "@/lib/theme";
import { Text } from "@/components/ui/text";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { useT } from "@/lib/i18n/locale-context";

const WHITE_75 = "rgba(255,255,255,0.75)";

/**
 * "Available?" on the green header (member reference pages 6 and 9): a lighter
 * translucent panel with the question, one muted line and the switch. Turning
 * it on tells her manager she is free for the next two hours (`onSet(true)`);
 * it turns itself off when they pass (lib/availability.ts: an end time that
 * is now or earlier reads as off, and the status refreshes every minute).
 * Turning it off ends it now. On shift it is on and locked. The flip shows at
 * once; while the request runs the switch is busy and a second tap does
 * nothing; if it fails the switch goes back and a message shows. What each tap
 * does is decided by lib/availability.ts (availabilityTap).
 */
export function AvailableCard({
  status,
  now,
  hasHelper,
  onSet,
}: {
  status: RosaAvailabilityStatus;
  now: number;
  hasHelper: boolean;
  /** Resolves once saved and refreshed; rejects when it could not be saved. */
  onSet: (on: boolean) => Promise<unknown>;
}) {
  const t = useT();
  const [pending, setPending] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // A ref as well as state: two taps in one frame both see the old state.
  const inFlight = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const view = availabilitySwitch({
    status: status.status,
    until: status.until,
    now,
    busy,
    quiet: status.quiet,
    timeOff: status.timeOff,
  });
  const shown = shownSwitchValue(view, pending);

  const change = async (next: boolean) => {
    const action = availabilityTap({
      value: shown,
      next,
      onShift: status.status === "on_shift",
      quiet: status.quiet,
      busy: inFlight.current,
      hasHelper,
    });
    if (action === "ignore") return;
    if (action === "refuse_quiet") {
      // The switch stays off and the message under it is already showing.
      void AccessibilityInfo.announceForAccessibility(t("today.hindiPuwedengMagAvailableSa"));
      return;
    }
    inFlight.current = true;
    setFailed(false);
    setBusy(true);
    setPending(next);
    try {
      await onSet(next);
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      inFlight.current = false;
      if (alive.current) {
        setBusy(false);
        setPending(null);
      }
    }
  };

  const label = t("today.availableKaBa");
  const note = failed ? t("today.hindiNaSaveSubukanUlit") : view.noteKey ? t(view.noteKey) : null;

  return (
    <View style={styles.panel}>
      <View style={styles.texts}>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.line}>{t(availabilityLineKey(view))}</Text>
        {shown && view.untilLabelInput !== null ? (
          <Text style={styles.until} testID="available-until">
            {t("today.availableOnUntil", {
              time: formatClockTime(new Date(view.untilLabelInput).toISOString()),
            })}
          </Text>
        ) : null}
        {note ? (
          <Text style={styles.note} accessibilityLiveRegion="polite" testID="available-note">
            {note}
          </Text>
        ) : null}
      </View>
      <ToggleSwitch
        testID="available-switch"
        onGreen
        value={shown}
        busy={view.busy}
        disabled={view.disabled}
        accessibilityLabel={view.hintKey ? `${label}. ${t(view.hintKey)}` : label}
        onValueChange={(next) => void change(next)}
      />
    </View>
  );
}

/** The panel's final size as bars, while her details load (no text that later changes). */
export function AvailableCardSkeleton() {
  return (
    <View style={styles.panel} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.texts}>
        <View style={[styles.bar, { width: 84, height: 12 }]} />
        <View style={[styles.bar, { width: "88%", height: 9, marginTop: 6 }]} />
      </View>
      <View style={[styles.bar, { width: 40, height: 24, borderRadius: 12 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  texts: { flex: 1, gap: 2 },
  title: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.cardCream,
  },
  line: { ...type.small, color: WHITE_75 },
  until: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 18,
    color: colors.cardCream,
  },
  note: { ...type.small, color: colors.apricotTint },
  bar: { borderRadius: 6, backgroundColor: "rgba(255,255,255,0.22)" },
});
