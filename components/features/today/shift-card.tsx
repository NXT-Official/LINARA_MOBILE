import { StyleSheet, View } from "react-native";

import type { RosaAvailabilityStatus } from "@/lib/availability";
import { restDayLabel, shiftHoursLabel } from "@/lib/shift-chips";
import {
  AvailableCard,
  AvailableCardSkeleton,
} from "@/components/features/availability/available-card";
import type { HelperProfileSummary } from "@/services/api/helper-profile";
import { Chip } from "@/components/ui/chip";

/**
 * The shift card inside Today's green header (member reference pages 6 and 9):
 * hours and rest day as chips, then the "Available?" panel. A shift or rest day
 * that is not set draws no chip for it rather than a broken one.
 */
export function ShiftCard({
  profile,
  availability,
  onSetAvailable,
}: {
  profile: HelperProfileSummary | null;
  availability: RosaAvailabilityStatus & { now: number };
  onSetAvailable: (on: boolean) => Promise<unknown>;
}) {
  const hours = profile ? shiftHoursLabel(profile.shiftStart, profile.shiftEnd) : null;
  const rest = profile ? restDayLabel(profile.weeklyRestDay) : null;

  if (!profile) {
    return (
      <View style={styles.wrap}>
        <View style={styles.chips} accessibilityElementsHidden importantForAccessibility="no">
          <View style={[styles.chipBar, { width: 112 }]} />
          <View style={[styles.chipBar, { width: 132 }]} />
        </View>
        <AvailableCardSkeleton />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {hours || rest ? (
        <View style={styles.chips}>
          {hours ? (
            <Chip testID="shift-hours" variant="onGreen" icon="time-outline" label={hours} />
          ) : null}
          {rest ? (
            <Chip testID="shift-rest-day" variant="onGreen" icon="sunny-outline" label={rest} />
          ) : null}
        </View>
      ) : null}
      <AvailableCard
        status={availability}
        now={availability.now}
        hasHelper={Boolean(profile.id)}
        onSet={onSetAvailable}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  // A chip's final height (11 pt text, 4 pt padding either side).
  chipBar: { height: 26, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.16)" },
});
