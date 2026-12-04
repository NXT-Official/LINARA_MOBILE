import { useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useBackToClose } from "@/hooks/use-back-to-close";
import { authMetrics as m, authScale, colors } from "@/lib/theme";
import { languageMenuPlacement } from "@/lib/language-menu-placement";
import { LOCALES, localeChipCode, localeLabel } from "@/lib/i18n/locales";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { Text } from "@/components/ui/text";

/** Where the list drops if the chip's position can't be measured. */
const CHIP_FALLBACK_TOP = 96;
/** Gap between the chip and the list under it, and the list's margin to the screen's edges. */
const LIST_GAP = 8;
const SCREEN_MARGIN = 16;
/** One language row; also what the placement rule counts with. */
const OPTION_MIN_HEIGHT = 44;

/**
 * Picks the app's language, as the Business Console's menu does. The inline
 * menu opens in place and hardware Back closes it before leaving the screen.
 * Each option is written in its own language. `onOpen` lets a screen bring
 * the opened list into view when the menu sits at its bottom (QA staging-1103 F3).
 * `variant="chip"` is the sign-in frame's top-right chip (translate icon and the
 * language code, "EN"); its list drops from the chip inside a transparent
 * Modal, so it is drawn above everything on both platforms (no zIndex or
 * elevation fight with the card), a tap outside closes it, and Android Back
 * reaches `onRequestClose` first. The list sits 8 pt under the chip, its right
 * edge on the chip's right edge, never closer than 16 pt to a screen edge; if
 * the screen is short it is capped in height and scrolls. The chip is the
 * drawing's size times `authScale`. `tone="onLight"` is the same chip on a
 * white surface (the account sheet): grey fill, green icon and code, and a
 * small chevron, as drawn on page 7.
 */
export function LanguageMenu({
  onOpen,
  variant = "inline",
  tone = "onGreen",
}: { onOpen?: () => void; variant?: "inline" | "chip"; tone?: "onGreen" | "onLight" } = {}) {
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [open, setOpen] = useState(false);
  const chip = variant === "chip";
  const light = chip && tone === "onLight";
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const k = authScale(windowWidth);
  const chipRef = useRef<View>(null);
  // Where the chip sits in the window, measured when the menu opens.
  const [anchor, setAnchor] = useState<{ top: number; height: number; right: number } | null>(null);

  // The inline list has no window of its own: Back must close it first, and
  // only on the screen she is looking at (the hook's focus check).
  useBackToClose(!chip && open, () => setOpen(false));

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    if (onOpen) requestAnimationFrame(onOpen);
    if (!chip) {
      setOpen(true);
      return;
    }
    const node = chipRef.current;
    const show = (top: number, height: number, right: number) => {
      setAnchor({ top, height, right });
      setOpen(true);
    };
    // NaN = not measured: languageMenuPlacement then drops the list at CHIP_FALLBACK_TOP.
    if (!node) return show(Number.NaN, 0, 16);
    node.measureInWindow((x, y, w, h) => {
      // Measuring can report zeros before layout; fall back to a sane spot.
      if (!w && !h) return show(Number.NaN, 0, 16);
      show(y, h, Math.max(SCREEN_MARGIN, windowWidth - (x + w)));
    });
  };

  // Under the chip, or above it when the rows do not fit there (lib/language-menu-placement.ts).
  const placement = languageMenuPlacement({
    chipTop: anchor?.top ?? Number.NaN,
    chipHeight: anchor?.height ?? 0,
    windowHeight,
    rows: LOCALES.length,
    rowHeight: OPTION_MIN_HEIGHT,
    gap: LIST_GAP,
    margin: SCREEN_MARGIN,
    fallbackTop: CHIP_FALLBACK_TOP,
  });
  const maxHeight = placement.maxHeight;
  const anchorStyle = anchor
    ? placement.side === "below"
      ? { top: placement.offset, right: anchor.right }
      : { top: undefined, bottom: placement.offset, right: anchor.right }
    : null;
  const Rows = chip ? ScrollView : View;
  const list = (
    <View
      style={[
        styles.list,
        chip && styles.chipList,
        chip ? anchorStyle : null,
        chip && { maxWidth: windowWidth - 2 * SCREEN_MARGIN },
      ]}
      accessibilityRole="radiogroup"
    >
      <Rows
        {...(chip
          ? { style: { maxHeight }, bounces: false, showsVerticalScrollIndicator: false }
          : {})}
      >
        {LOCALES.map((l) => {
          const selected = l.code === locale;
          return (
            <Pressable
              key={l.code}
              onPress={() => {
                setLocale(l.code);
                setOpen(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={styles.option}
            >
              <Text style={[styles.optionText, selected && styles.optionSelected]}>{l.label}</Text>
              {selected ? <Ionicons name="checkmark" size={18} color={colors.pineTeal} /> : null}
            </Pressable>
          );
        })}
      </Rows>
    </View>
  );

  return (
    <View style={chip ? styles.chipWrap : styles.wrap}>
      <Pressable
        ref={chipRef}
        testID="language-toggle"
        collapsable={false}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t("language.current", { language: localeLabel(locale) })}
        hitSlop={8}
        style={[
          chip ? styles.chip : styles.toggle,
          light && styles.chipLight,
          chip && {
            minHeight: m.chipHeight * k,
            minWidth: m.chipMinWidth * k,
            paddingHorizontal: m.chipPadX * k,
            gap: m.chipGap * k,
            borderRadius: (m.chipHeight * k) / 2,
          },
        ]}
      >
        {chip ? (
          <>
            <Ionicons
              name="language"
              size={m.chipIcon * k}
              color={light ? colors.headerGreen : colors.cardCream}
            />
            <Text
              style={[styles.chipText, light && styles.chipTextLight, { fontSize: m.chipFont * k }]}
            >
              {localeChipCode(locale)}
            </Text>
            {light ? <Ionicons name="chevron-down" size={14 * k} color={colors.mutedInk} /> : null}
          </>
        ) : (
          <>
            <Ionicons name="language-outline" size={18} color={colors.pineTeal} />
            <Text style={styles.toggleText}>
              {t("language.current", { language: localeLabel(locale) })}
            </Text>
            <Ionicons
              name={open ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.mutedInk}
            />
          </>
        )}
      </Pressable>
      {open && !chip ? list : null}
      {chip ? (
        <Modal
          visible={open}
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          animationType="none"
          onRequestClose={() => setOpen(false)}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
          />
          {list}
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
  },
  chipWrap: { alignItems: "flex-end" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 36,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  chipText: { fontSize: 12, fontWeight: "700", color: colors.cardCream },
  chipLight: { backgroundColor: colors.greyChip },
  chipTextLight: { color: colors.headerGreen },
  // Positioned from the chip's measured spot (top and right come from state).
  chipList: {
    position: "absolute",
    top: CHIP_FALLBACK_TOP,
    right: 16,
    minWidth: 124,
    elevation: 8,
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  toggleText: { fontSize: 14, fontWeight: "700", color: colors.pineTeal },
  list: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardCream,
    overflow: "hidden",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: OPTION_MIN_HEIGHT,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: { fontSize: 15, color: colors.ink },
  optionSelected: { fontWeight: "700", color: colors.pineTeal },
});
