import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";

import { clampBubble } from "@/lib/bubble-position";
import { colors, space, type } from "@/lib/theme";
import { PressFeedback, useReducedMotion } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";

type Box = { x: number; y: number; width: number; height: number };
const QUESTION_MARK = "?";
const INFO_MARK = "i";
const ENTER_MS = 150;
const RISE = 4;

/**
 * Help bubbles (reference page 8).
 * - `kind="question"`: a small sage circle with "?" placed right after a title.
 * - `kind="info"`: an "i" circle and `infoLabel` ("Learn more", sentence case).
 * Pressing opens a bubble under the trigger: dark (#1E2B20, white words) by
 * default, or `surface="light"` (white card, shadow, ink words) for a main
 * headline. `title` is an optional Bold first line. The bubble stays 16 pt
 * inside the screen edges, flips above near the bottom, closes on a press
 * anywhere else (this includes a second press on the trigger, which sits under
 * the screen-wide catcher), on Android Back, and on rotation or resize. It is
 * announced to screen readers. `label` is the trigger's accessible name.
 * Enter is a 150 ms fade and 4 pt rise; none under "reduce motion".
 */
export function HelpTip({
  kind,
  label,
  body,
  title,
  infoLabel,
  surface = "dark",
  testID,
}: {
  kind: "question" | "info";
  label: string;
  body: string;
  title?: string;
  /** The visible words next to the "i" ("Learn more"). Used by `kind="info"`. */
  infoLabel?: string;
  surface?: "dark" | "light";
  testID?: string;
}) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const ring = useFocusRing();
  const triggerRef = useRef<View>(null);
  // The window size when it opened: a rotation or resize moves everything the
  // bubble was measured against, so a different size means closed.
  const [openAt, setOpenAt] = useState<{ w: number; h: number } | null>(null);
  const open = openAt !== null && openAt.w === width && openAt.h === height;
  const [anchor, setAnchor] = useState<Box>();
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null);
  const [enter] = useState(() => new Animated.Value(0));
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const close = useCallback(() => {
    setOpenAt(null);
    setBubbleHeight(null);
  }, []);

  const show = () => {
    const node = triggerRef.current;
    const fallback: Box = { x: space.screenSide, y: 0, width: 0, height: 0 };
    const reveal = (a: Box) => {
      if (!alive.current) return;
      setAnchor(a);
      setBubbleHeight(null);
      enter.setValue(0);
      setOpenAt({ w: width, h: height });
      void AccessibilityInfo.announceForAccessibility(title ? `${title}. ${body}` : body);
    };
    if (!node) return reveal(fallback);
    node.measureInWindow((x, y, w, h) => reveal(w || h ? { x, y, width: w, height: h } : fallback));
  };

  const toggle = () => (open ? close() : show());

  const margin = space.screenSide;
  const bubbleWidth = Math.max(0, Math.min(width - 2 * margin, Math.max(200, width * 0.6)));
  const placed =
    open && anchor && bubbleHeight !== null
      ? clampBubble({
          trigger: anchor,
          bubble: { width: bubbleWidth, height: bubbleHeight },
          screen: { width, height },
          margin,
        })
      : null;

  // Start the enter once the bubble has been measured and placed.
  const measured = placed !== null;
  useEffect(() => {
    if (!measured) return;
    if (reduced) {
      enter.setValue(1);
      return;
    }
    const anim = Animated.timing(enter, {
      toValue: 1,
      duration: ENTER_MS,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [measured, reduced, enter]);

  const light = surface === "light";
  const rise = placed?.placement === "above" ? RISE : -RISE;

  return (
    <>
      <View ref={triggerRef} collapsable={false} style={styles.triggerWrap}>
        <PressFeedback
          testID={testID}
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open }}
          hitSlop={kind === "question" ? 13 : { top: 13, bottom: 13, left: 4, right: 4 }}
          {...ring.handlers}
          style={[kind === "question" ? styles.question : styles.info, ring.style]}
        >
          <View style={[styles.circle, kind === "info" && styles.circleSmall]}>
            <Text style={[type.chipSmall, styles.mark, kind === "info" && styles.markSmall]}>
              {kind === "question" ? QUESTION_MARK : INFO_MARK}
            </Text>
          </View>
          {kind === "info" && infoLabel ? (
            <Text style={[type.chip, styles.infoLabel]}>{infoLabel}</Text>
          ) : null}
        </PressFeedback>
      </View>
      <Modal
        visible={open}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="none"
        onRequestClose={close}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
        <Animated.View
          accessibilityViewIsModal
          accessibilityLiveRegion="polite"
          onAccessibilityEscape={close}
          onLayout={(e: LayoutChangeEvent) => {
            const h = e.nativeEvent.layout.height;
            setBubbleHeight((prev) => (prev === h ? prev : h));
          }}
          style={[
            styles.bubble,
            light ? styles.bubbleLight : styles.bubbleDark,
            {
              width: bubbleWidth,
              left: placed?.left ?? margin,
              top: placed?.top ?? 0,
              opacity: placed ? enter : 0,
              transform: [
                {
                  translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }),
                },
              ],
            },
          ]}
        >
          {title ? (
            <Text style={[type.item, { color: light ? colors.ink : colors.cardCream }]}>
              {title}
            </Text>
          ) : null}
          <Text style={[type.body, { color: light ? colors.mutedInk : colors.cardCream }]}>
            {body}
          </Text>
        </Animated.View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerWrap: { alignSelf: "center" },
  question: { alignItems: "center", justifyContent: "center", marginLeft: 6 },
  info: { flexDirection: "row", alignItems: "center", gap: 6 },
  circle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.sageTint,
    alignItems: "center",
    justifyContent: "center",
  },
  circleSmall: { width: 16, height: 16, borderRadius: 8 },
  mark: { color: colors.headerGreen, fontSize: 10, lineHeight: 14, textAlign: "center" },
  markSmall: { fontSize: 9, lineHeight: 12 },
  infoLabel: { color: colors.headerGreen, fontSize: 12 },
  bubble: {
    position: "absolute",
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 2,
  },
  bubbleDark: { backgroundColor: colors.ink, borderRadius: 12 },
  bubbleLight: {
    backgroundColor: colors.cardCream,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.neutralTint,
    elevation: 6,
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
});
