import { useCallback, type ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radii } from "@/lib/theme";

/**
 * The green top of every member screen (reference pages 6 and 7): header green
 * with the large soft circle at the top right, bottom corners rounded about
 * 24, running up under the status bar (it pads itself by the inset, so the
 * screens below it do not). The status bar's icons turn light while a screen
 * with this frame is shown; the tab layout puts them back when she leaves for
 * a screen without it. The circle is plain low-opacity white: no blur, no
 * gradient, no animation.
 */
export function HeaderFrame({ children, testID }: { children?: ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
    }, []),
  );

  return (
    <View testID={testID} style={[styles.frame, { paddingTop: insets.top + 12 }]}>
      <View pointerEvents="none" style={styles.clip}>
        <View
          style={[
            styles.circle,
            {
              width: width * 0.5,
              height: width * 0.5,
              borderRadius: width,
              left: width * 0.64,
              top: -width * 0.3,
            },
          ]}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.headerGreen,
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: radii.sheetTop,
    borderBottomRightRadius: radii.sheetTop,
  },
  clip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
    borderBottomLeftRadius: radii.sheetTop,
    borderBottomRightRadius: radii.sheetTop,
  },
  circle: { position: "absolute", backgroundColor: "rgba(255,255,255,0.08)" },
});
