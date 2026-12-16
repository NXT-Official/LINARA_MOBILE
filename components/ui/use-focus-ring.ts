import { useState } from "react";
import type { ViewStyle } from "react-native";

import { colors, focusRing } from "@/lib/theme";

/**
 * The visible focus ring for a pressable (keyboard, switch access, TV remote):
 * the sign-in fields' dark green, drawn as an outline just outside the control
 * so nothing moves. `onDark` swaps it for white on the green header.
 */
export function useFocusRing(onDark = false): {
  handlers: { onFocus: () => void; onBlur: () => void };
  style: ViewStyle | null;
} {
  const [focused, setFocused] = useState(false);
  return {
    handlers: { onFocus: () => setFocused(true), onBlur: () => setFocused(false) },
    style: focused
      ? {
          outlineStyle: "solid",
          outlineColor: onDark ? colors.cardCream : focusRing.border,
          outlineWidth: focusRing.borderWidth,
          outlineOffset: 2,
        }
      : null,
  };
}
