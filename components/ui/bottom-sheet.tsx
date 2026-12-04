import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  findNodeHandle,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radii, space, type } from "@/lib/theme";
import { useReducedMotion } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

const ENTER_MS = 280;
const EXIT_MS = 180;
const MAX_HEIGHT_RATIO = 0.9;

/**
 * A modal sheet from the bottom (reference page 7 and the task sheet): a dim
 * scrim, a white panel with 24 pt top corners and a grab bar, safe-area padding
 * at the bottom, at most 90% of the window tall with its content scrolling
 * inside. It closes on a scrim press and on Android Back (`onClose`). Screen
 * readers treat it as modal and are moved to `title`, which the sheet draws
 * as its heading. It slides up in about 280 ms and leaves in 180 ms; under the
 * OS "reduce motion" setting it only fades. Closing while it is still opening
 * reverses from where it is. No swipe-down: react-native-gesture-handler and
 * reanimated are not dependencies.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  hideTitle,
  children,
  testID,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Keep `title` for screen readers only (the account sheet opens on her name, not a heading). */
  hideTitle?: boolean;
  children?: ReactNode;
  testID?: string;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  // The Modal stays mounted until the exit has played.
  const [mounted, setMounted] = useState(visible);
  const titleRef = useRef<View>(null);
  const visibleRef = useRef(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    visibleRef.current = visible;
    const anim = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduced ? 0 : visible ? ENTER_MS : EXIT_MS,
      easing: visible ? Easing.bezier(0.2, 0.8, 0.2, 1) : Easing.bezier(0.4, 0, 1, 1),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      // Reopened mid-exit: the stopped animation reports not finished.
      if (finished && !visibleRef.current) setMounted(false);
    });
    return () => anim.stop();
  }, [visible, reduced, progress]);

  // Hand screen-reader focus to the title once the sheet is on screen.
  useEffect(() => {
    if (!visible || !mounted) return;
    const timer = setTimeout(() => {
      const node = titleRef.current ? findNodeHandle(titleRef.current) : null;
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 350);
    return () => clearTimeout(timer);
  }, [visible, mounted]);

  if (!mounted && !visible) return null;

  const translateY = reduced
    ? 0
    : progress.interpolate({ inputRange: [0, 1], outputRange: [windowHeight, 0] });

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.root} testID={testID}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              maxHeight: windowHeight * MAX_HEIGHT_RATIO,
              paddingBottom: insets.bottom + space.screenSide,
              opacity: reduced ? progress : 1,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={styles.grab} importantForAccessibility="no-hide-descendants" />
          <View
            ref={titleRef}
            collapsable={false}
            accessible
            accessibilityRole="header"
            style={hideTitle ? styles.titleHidden : undefined}
          >
            <Text style={[type.sheetHeading, styles.title]}>{title}</Text>
          </View>
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  scrim: { backgroundColor: "rgba(30,43,32,0.45)" },
  sheet: {
    backgroundColor: colors.cardCream,
    borderTopLeftRadius: radii.sheetTop,
    borderTopRightRadius: radii.sheetTop,
    paddingHorizontal: space.screenSide,
    paddingTop: 8,
  },
  grab: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.ringTrack,
    marginBottom: 12,
  },
  title: { color: colors.ink, marginBottom: 12 },
  // Still on screen (so a screen reader can land on it), but one point high and clear.
  titleHidden: { height: 1, overflow: "hidden", opacity: 0, marginBottom: 7 },
  content: { gap: space.cardGap, paddingBottom: 4 },
});
