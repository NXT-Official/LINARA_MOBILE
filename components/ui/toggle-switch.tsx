import { useEffect, useState } from "react";
import { Animated, StyleSheet } from "react-native";

import { colors, radii } from "@/lib/theme";
import { PressFeedback, useReducedMotion } from "@/components/ui/press-feedback";
import { useFocusRing } from "@/components/ui/use-focus-ring";

const W = 40;
const H = 24;
const KNOB = 18;
const INSET = (H - KNOB) / 2;
const TRAVEL = W - KNOB - 2 * INSET;

/**
 * The "Available?" switch (reference pages 6 and 9): a track with a white knob.
 * `onGreen` is for the green header (a translucent white track; on, the track
 * turns sage and the knob header green so its position stays readable); on a
 * light background the track is header green when on and grey when off. The
 * knob springs (transform only; no motion under the OS "reduce motion"
 * setting). `busy` dims it and ignores presses while a change is saved;
 * `disabled` does the same without the busy state. The touch target is 44 pt.
 */
export function ToggleSwitch({
  value,
  onValueChange,
  accessibilityLabel,
  onGreen,
  disabled,
  busy,
  testID,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  onGreen?: boolean;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}) {
  const reduced = useReducedMotion();
  const [knob] = useState(() => new Animated.Value(value ? 1 : 0));
  const ring = useFocusRing(onGreen);
  const inactive = Boolean(disabled) || Boolean(busy);

  useEffect(() => {
    if (reduced) {
      knob.setValue(value ? 1 : 0);
      return;
    }
    const anim = Animated.spring(knob, {
      toValue: value ? 1 : 0,
      stiffness: 520,
      damping: 32,
      mass: 1,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [value, reduced, knob]);

  const track = onGreen
    ? value
      ? colors.sageTint
      : "rgba(255,255,255,0.32)"
    : value
      ? colors.headerGreen
      : colors.ringTrack;
  const knobColor = onGreen && value ? colors.headerGreen : colors.cardCream;

  return (
    <PressFeedback
      testID={testID}
      onPress={() => onValueChange(!value)}
      disabled={inactive}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: inactive, busy: Boolean(busy) }}
      hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
      {...ring.handlers}
      style={[styles.track, { backgroundColor: track }, inactive && styles.inactive, ring.style]}
    >
      <Animated.View
        style={[
          styles.knob,
          {
            backgroundColor: knobColor,
            transform: [
              { translateX: knob.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] }) },
            ],
          },
        ]}
      />
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  track: {
    width: W,
    height: H,
    borderRadius: radii.chip,
    padding: INSET,
    justifyContent: "center",
  },
  inactive: { opacity: 0.55 },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    elevation: 1,
    shadowColor: colors.ink,
    shadowOpacity: 0.2,
    shadowRadius: 1.5,
    shadowOffset: { width: 0, height: 1 },
  },
});
