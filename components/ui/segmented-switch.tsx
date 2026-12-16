import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View, type LayoutChangeEvent } from "react-native";

import { colors, fonts, radii } from "@/lib/theme";
import { PressFeedback, useReducedMotion } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";

export type SegmentedOption<K extends string> = { key: K; label: string; testID?: string };

const PAD = 3;

function Segment({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const ring = useFocusRing();
  return (
    <PressFeedback
      testID={testID}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      {...ring.handlers}
      style={[styles.segment, ring.style]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          { fontFamily: selected ? fonts.bodySemiBold : fonts.body },
          { color: selected ? colors.ink : colors.mutedInk },
        ]}
      >
        {label}
      </Text>
    </PressFeedback>
  );
}

/**
 * The view switch (reference page 9): two or three options on a background
 * track, a white pill with a soft shadow under the selected one. The selected
 * label is SemiBold ink, the others Regular muted. The pill slides with a
 * spring (transform only); with the OS "reduce motion" setting on it jumps.
 * Built on RN's Animated: react-native-reanimated is not a dependency.
 * Options beyond the third are ignored; a `value` that is not an option shows
 * no pill.
 */
export function SegmentedSwitch<K extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
}: {
  options: readonly SegmentedOption<K>[];
  value: K;
  onChange: (key: K) => void;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const opts = options.slice(0, 3);
  const index = opts.findIndex((o) => o.key === value);
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const segWidth = opts.length ? Math.max(0, (trackWidth - 2 * PAD) / opts.length) : 0;
  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(false);

  useEffect(() => {
    if (index < 0 || !segWidth) return;
    const target = index * segWidth;
    if (reduced || !placed.current) {
      x.setValue(target);
      placed.current = true;
      return;
    }
    const anim = Animated.spring(x, {
      toValue: target,
      stiffness: 420,
      damping: 34,
      mass: 1,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [index, segWidth, reduced, x]);

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width)}
      style={styles.track}
    >
      {index >= 0 && segWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.pill, { width: segWidth, transform: [{ translateX: x }] }]}
        />
      ) : null}
      {opts.map((o) => (
        <Segment
          key={o.key}
          label={o.label}
          selected={o.key === value}
          testID={o.testID}
          onPress={() => {
            if (o.key !== value) onChange(o.key);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: PAD,
    borderRadius: radii.button,
    backgroundColor: colors.sand,
  },
  pill: {
    position: "absolute",
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radii.button - 3,
    backgroundColor: colors.cardCream,
    elevation: 1,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  segment: {
    flex: 1,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    borderRadius: radii.button - 3,
  },
  label: { fontSize: 12, lineHeight: 18, textAlign: "center" },
});
