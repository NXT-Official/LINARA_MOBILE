import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors } from "@/lib/theme";
import { LOCALES, localeChipCode, localeLabel } from "@/lib/i18n/locales";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { Text } from "@/components/ui/text";

/**
 * Picks the app's language, as the Business Console's menu does. Opens in
 * place rather than as a dialog, so hardware Back never has a sheet to close.
 * Each option is written in its own language. `onOpen` lets a screen bring
 * the opened list into view when the menu sits at its bottom (QA staging-1103 F3).
 * `variant="chip"` is the sign-in frame's top-right chip (translate icon and the
 * language code, "EN"); its list drops down over the screen from the chip.
 */
export function LanguageMenu({
  onOpen,
  variant = "inline",
}: { onOpen?: () => void; variant?: "inline" | "chip" } = {}) {
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [open, setOpen] = useState(false);
  const chip = variant === "chip";

  return (
    <View style={chip ? styles.chipWrap : styles.wrap}>
      <Pressable
        onPress={() => {
          if (!open && onOpen) requestAnimationFrame(onOpen);
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t("language.current", { language: localeLabel(locale) })}
        hitSlop={8}
        style={chip ? styles.chip : styles.toggle}
      >
        {chip ? (
          <>
            <Ionicons name="language" size={18} color={colors.cardCream} />
            <Text style={styles.chipText}>{localeChipCode(locale)}</Text>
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
      {open ? (
        <View style={[styles.list, chip && styles.chipList]} accessibilityRole="radiogroup">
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
                <Text style={[styles.optionText, selected && styles.optionSelected]}>
                  {l.label}
                </Text>
                {selected ? <Ionicons name="checkmark" size={18} color={colors.pineTeal} /> : null}
              </Pressable>
            );
          })}
        </View>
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
  chipWrap: { alignItems: "flex-end", zIndex: 10 },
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
  chipList: { position: "absolute", top: 44, right: 0, minWidth: 180, elevation: 6, zIndex: 10 },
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
    minHeight: 44,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: { fontSize: 15, color: colors.ink },
  optionSelected: { fontWeight: "700", color: colors.pineTeal },
});
