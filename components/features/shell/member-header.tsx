import { useState, type ReactNode } from "react";
import { StyleSheet, Text as NativeText, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useT } from "@/lib/i18n/locale-context";
import { householdLine, greetingParts } from "@/lib/member-header";
import { greetingFor } from "@/lib/today";
import { colors, type } from "@/lib/theme";
import { useMemberHeader } from "@/hooks/use-member-header";
import { useWorkplaces } from "@/hooks/use-workplaces";
import { AccountSheet } from "@/components/features/shell/account-sheet";
import { HeaderFrame } from "@/components/features/shell/header-frame";
import { HouseSheet } from "@/components/features/shell/house-sheet";
import { AccentText } from "@/components/ui/accent-text";
import { LogoMark } from "@/components/ui/auth-frame";
import { HelpTip } from "@/components/ui/help-tip";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";

const WHITE_75 = "rgba(255,255,255,0.75)";
const BAR = "rgba(255,255,255,0.22)";
// Font settings grow these only a little: the pill and the circle share a row.
const MAX_SCALE = 1.2;

/** A grey-green bar the size of the text line it stands in for, so nothing moves when the text arrives. */
function Bar({ width, line, bar }: { width: number | `${number}%`; line: number; bar: number }) {
  return (
    <View style={{ height: line, justifyContent: "center" }} accessibilityElementsHidden>
      <View style={{ width, height: bar, borderRadius: bar / 2, backgroundColor: BAR }} />
    </View>
  );
}

/**
 * The green header of every member screen (reference pages 6 and 7). Left, the
 * household pill: logo, household name and "Job · Living arrangement". It opens
 * the household switcher only when she works in more than one house; otherwise
 * it is not a button. Right, her initials, which open the account sheet. Under
 * them either the Today `greeting` (her first name in apricot) or a `title`
 * with one apricot `accent` word and a "?" tip (`tip`); `children` sit in the
 * green below that (Today's shift card). While her details load the text is
 * drawn as bars of its final size.
 */
export function MemberHeader({
  greeting,
  title,
  accent,
  tip,
  children,
  testID,
}: {
  greeting?: boolean;
  title?: string;
  accent?: string;
  tip?: { title: string; body: string; label: string };
  children?: ReactNode;
  testID?: string;
}) {
  const t = useT();
  const me = useMemberHeader();
  const places = useWorkplaces(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [housesOpen, setHousesOpen] = useState(false);

  const line = householdLine(me.job, me.living);
  const name = me.householdName ?? t("shell.noHousehold");
  const switchable = places.multi && !me.loading;

  const pill = (
    <>
      <LogoMark size={32} tile={colors.headerGreenDeep} />
      <View style={styles.pillText}>
        {me.loading ? (
          <>
            <Bar width={104} line={type.switcherName.lineHeight} bar={12} />
            <Bar width={72} line={type.smallest.lineHeight} bar={8} />
          </>
        ) : (
          <>
            <Text
              style={[type.switcherName, styles.pillName]}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_SCALE}
            >
              {name}
            </Text>
            {line ? (
              <Text
                style={[type.smallest, styles.pillLine]}
                numberOfLines={1}
                maxFontSizeMultiplier={MAX_SCALE}
              >
                {line}
              </Text>
            ) : null}
          </>
        )}
      </View>
      {switchable ? <Ionicons name="chevron-down" size={16} color={WHITE_75} /> : null}
    </>
  );

  const first = greetingParts(greeting ? greetingFor(new Date()) : "", me.firstName);

  return (
    <HeaderFrame testID={testID ?? "member-header"}>
      <View style={styles.topRow}>
        {switchable ? (
          <PressFeedback
            testID="household-pill"
            accessibilityRole="button"
            accessibilityLabel={t("shell.switchLabel", { name })}
            onPress={() => setHousesOpen(true)}
            style={styles.pill}
          >
            {pill}
          </PressFeedback>
        ) : (
          <View testID="household-pill" style={styles.pill}>
            {pill}
          </View>
        )}

        <PressFeedback
          testID="account-open"
          accessibilityRole="button"
          accessibilityLabel={
            me.fullName ? t("shell.accountOpen", { name: me.fullName }) : t("shell.accountTitle")
          }
          hitSlop={2}
          onPress={() => setAccountOpen(true)}
          style={styles.initials}
        >
          {me.loading ? null : (
            <Text style={[type.cardTitle, styles.initialsText]} maxFontSizeMultiplier={MAX_SCALE}>
              {me.initials}
            </Text>
          )}
        </PressFeedback>
      </View>

      {greeting ? (
        me.loading ? (
          <View style={styles.heading}>
            <Bar width="62%" line={type.greeting.lineHeight} bar={18} />
          </View>
        ) : (
          <Text
            accessibilityRole="header"
            style={[type.greeting, styles.heading, styles.white]}
            maxFontSizeMultiplier={1.3}
          >
            {first.before}
            {first.name ? <NativeText style={styles.apricot}>{first.name}</NativeText> : null}
            {first.after}
          </Text>
        )
      ) : title ? (
        <View style={[styles.heading, styles.titleRow]}>
          <View accessibilityRole="header" style={styles.titleText}>
            <AccentText text={title} accent={accent} on="green" style={type.screenTitle} />
          </View>
          {tip ? (
            <HelpTip
              kind="question"
              surface="light"
              label={tip.label}
              title={tip.title}
              body={tip.body}
            />
          ) : null}
        </View>
      ) : null}

      {children ? <View style={styles.children}>{children}</View> : null}

      <AccountSheet
        visible={accountOpen}
        onClose={() => setAccountOpen(false)}
        fullName={me.fullName}
        initials={me.initials}
        phone={me.phone}
      />
      <HouseSheet visible={housesOpen} onClose={() => setHousesOpen(false)} places={places} />
    </HeaderFrame>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  pill: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  pillText: { flexShrink: 1 },
  pillName: { color: colors.cardCream },
  pillLine: { color: WHITE_75 },
  initials: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  initialsText: { color: colors.headerGreen },
  heading: { marginTop: 18 },
  white: { color: colors.cardCream },
  apricot: { color: colors.apricot },
  titleRow: { flexDirection: "row", alignItems: "center" },
  titleText: { flexShrink: 1 },
  children: { marginTop: 14 },
});
