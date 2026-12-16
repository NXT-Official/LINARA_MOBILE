import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radii, space, type } from "@/lib/theme";
import { Card } from "@/components/ui/card";
import { PressFeedback, useReducedMotion } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useFocusRing } from "@/components/ui/use-focus-ring";

/**
 * A folding card (reference page 6, "Private notes"): an icon tile, a Bold
 * title, an optional muted subtitle and a chevron that turns when open. The
 * parent owns `expanded`; the children are mounted only while it is true.
 */
export function SectionCard({
  icon,
  title,
  subtitle,
  expanded,
  onToggle,
  children,
  testID,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  subtitle?: string;
  expanded: boolean;
  onToggle: () => void;
  children?: ReactNode;
  testID?: string;
}) {
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(expanded ? 1 : 0));
  const ring = useFocusRing();

  useEffect(() => {
    if (reduced) {
      turn.setValue(expanded ? 1 : 0);
      return;
    }
    const anim = Animated.timing(turn, {
      toValue: expanded ? 1 : 0,
      duration: 200,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [expanded, reduced, turn]);

  return (
    <Card testID={testID} style={styles.card}>
      <PressFeedback
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
        accessibilityState={{ expanded }}
        {...ring.handlers}
        style={[styles.header, ring.style]}
      >
        <View style={styles.tile} importantForAccessibility="no-hide-descendants">
          <Ionicons name={icon} size={16} color={colors.headerGreen} />
        </View>
        <View style={styles.titles}>
          <Text style={[type.cardTitle, styles.title]}>{title}</Text>
          {subtitle ? <Text style={[type.smallest, styles.subtitle]}>{subtitle}</Text> : null}
        </View>
        <Animated.View
          style={{
            transform: [
              { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }) },
            ],
          }}
        >
          <Ionicons name="chevron-down" size={18} color={colors.mutedInk} />
        </Animated.View>
      </PressFeedback>
      {expanded ? <View style={styles.body}>{children}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, overflow: "hidden" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: space.cardPadding + 2,
    paddingVertical: space.cardPadding,
  },
  tile: {
    width: 32,
    height: 32,
    borderRadius: radii.button - 2,
    backgroundColor: colors.sageTint,
    alignItems: "center",
    justifyContent: "center",
  },
  titles: { flex: 1 },
  title: { color: colors.ink },
  subtitle: { color: colors.mutedInk },
  body: { paddingHorizontal: space.cardPadding + 2, paddingBottom: space.cardPadding },
});
