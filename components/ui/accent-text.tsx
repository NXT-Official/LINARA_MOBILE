import { Text as NativeText, type StyleProp, type TextStyle } from "react-native";

import { splitAccent } from "@/lib/accent";
import { colors } from "@/lib/theme";
import { Text } from "@/components/ui/text";

export { splitAccent };

/**
 * A heading with one accent word. `on="green"` is white text with the apricot
 * #E09F67 word (headers); `on="light"` (default) is ink with #BD6A28. `color`
 * and `accentColor` override either. The word is the first occurrence of
 * `accent`; if it is missing the text renders plain. Give the size and family
 * through `style` (spread a `type.*` token).
 */
export function AccentText({
  text,
  accent,
  on = "light",
  color,
  accentColor,
  style,
  testID,
}: {
  text: string;
  accent?: string;
  on?: "light" | "green";
  color?: string;
  accentColor?: string;
  style?: StyleProp<TextStyle>;
  testID?: string;
}) {
  const base = color ?? (on === "green" ? colors.cardCream : colors.ink);
  const word = accentColor ?? (on === "green" ? colors.apricot : colors.accentWord);
  const { before, match, after } = splitAccent(text, accent ?? "");
  return (
    <Text testID={testID} style={[style, { color: base }]}>
      {before}
      {match ? <NativeText style={{ color: word }}>{match}</NativeText> : null}
      {after}
    </Text>
  );
}
