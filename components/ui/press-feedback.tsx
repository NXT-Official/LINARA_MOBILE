import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

/** True while the system's "reduce motion" setting is on. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (alive) setReduced(on);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

const PRESS_MS = 160;
const RELEASE_MS = 220;
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A Pressable that answers a touch at once: it shrinks a little and dims
 * while held (transform and opacity only, 160 ms in, 220 ms out). With
 * reduce motion on, the size stays and only the dimming shows, with no
 * transition. A disabled one gives no press feedback.
 */
export function PressFeedback({
  style,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [held] = useState(() => new Animated.Value(0));
  // A disabled button's own dimming stays; the press dims from there.
  const flatOpacity = StyleSheet.flatten(style)?.opacity;
  const base = typeof flatOpacity === "number" ? flatOpacity : 1;

  const to = (value: number) =>
    Animated.timing(held, {
      toValue: value,
      duration: reduced ? 0 : value ? PRESS_MS : RELEASE_MS,
      easing: EASE,
      useNativeDriver: true,
    }).start();

  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        if (!disabled) to(1);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(0);
        onPressOut?.(e);
      }}
      style={[
        style,
        {
          opacity: held.interpolate({ inputRange: [0, 1], outputRange: [base, base * 0.85] }),
          transform: [
            {
              scale: reduced ? 1 : held.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] }),
            },
          ],
        },
      ]}
    />
  );
}
