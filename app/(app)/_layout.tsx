import { useEffect, type ComponentProps, type ReactNode } from "react";
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs, usePathname } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useQuery } from "@tanstack/react-query";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/lib/i18n/locale-context";
import type { MessageKey } from "@/lib/i18n/instance";
import { HR_SECTION_ENABLED } from "@/lib/hr-section";
import { featureOpen } from "@/lib/plan";
import { pillMetrics, tabLook, type TabRoute } from "@/lib/tab-look";
import { colors, type } from "@/lib/theme";
import { useSession } from "@/lib/session-context";
import { getMyEmployments } from "@/services/api/employment";
import { useAccountKind } from "@/hooks/use-account-kind";
import { useHouseholdPlan } from "@/hooks/use-household-plan";
import { TabIcon } from "@/components/features/shell/tab-icon";
import { StartupWait } from "@/components/ui/startup-wait";
import { Text } from "@/components/ui/text";

type TabButtonProps = { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string };

/** The five tabs, in their fixed order: outline icon and title key (reference page 8). */
const TABS: Record<TabRoute, { icon: ComponentProps<typeof Ionicons>["name"]; title: MessageKey }> =
  {
    today: { icon: "checkmark-circle-outline", title: "tabs.today" },
    week: { icon: "calendar-outline", title: "tabs.week" },
    pantry: { icon: "cube-outline", title: "tabs.pantry" },
    pay: { icon: "wallet-outline", title: "tabs.pay" },
    record: { icon: "document-text-outline", title: "tabs.record" },
  };

/**
 * A tab she can see but not open: no household means no board, pantry, week
 * or pay to show. Drawn in the locked grey (the icon and label already carry
 * it) rather than hidden, so the app still reads as the one she knows,
 * waiting for her next household.
 */
function LockedTab({
  children,
  style,
  label,
  reason,
  testID,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  label: string;
  /** Why it's closed, read after the tab's name. */
  reason: string;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={[style, styles.locked]}
      accessible
      accessibilityLabel={`${label}, ${reason}`}
      accessibilityState={{ disabled: true }}
    >
      {children}
    </View>
  );
}

/**
 * Main bottom tab navigator: Today, My week, Pantry, My pay, My record, drawn
 * as the member reference shows (outline icons, Sage pill on the active tab,
 * white bar with a thin top line). Also re-checks the session directly (not
 * just at app/index.tsx) so deep-linking straight into an (app) route can't
 * bypass the auth gate.
 *
 * Between households (her employment ended and she hasn't joined a new one,
 * ../LINARA/KNOWN_GAPS.md O4) only My Record opens: she can read and download
 * her history and join a new household with an invite code from there. The
 * other tabs stay visible, in the locked grey and not pressable. Her privacy
 * screen stays reachable too.
 *
 * Pantry off her household's plan stays pressable in the locked grey and
 * opens the "not on the plan" screen (app/(app)/pantry.tsx).
 *
 * The screens draw their own green header under the status bar, so the scene
 * has no top inset here.
 *
 * A manager who lands here (a deep link, a stale route) goes to their
 * dashboard instead.
 */
export default function AppTabsLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const t = useT();
  const { session, isLoading } = useSession();
  const pathname = usePathname();
  const kindQuery = useAccountKind();
  const employmentsQuery = useQuery({
    queryKey: ["my-employments", session?.user.id],
    queryFn: getMyEmployments,
    enabled: Boolean(session),
    // A household can end her employment while the app is open.
    refetchInterval: 5 * 60_000,
  });
  const householdPlanQuery = useHouseholdPlan();

  // The green headers turn the status bar's icons light; whatever she goes to
  // next (the manager's page) starts from dark again.
  useEffect(() => () => setStatusBarStyle("dark"), []);

  if (isLoading || (session && (employmentsQuery.isLoading || kindQuery.isLoading))) {
    return <StartupWait />;
  }

  // Losing the session in here means she already has an account (signed out,
  // or the token lapsed), so send her to sign-in rather than the invite-code
  // screen. First launch goes through app/index.tsx -> welcome instead.
  if (!session) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  if (kindQuery.data === "manager") {
    return <Redirect href="/manager" />;
  }

  // Couldn't check (offline, say): don't lock her out of what she had.
  const employed =
    employmentsQuery.isError || (employmentsQuery.data ?? []).some((e) => e.status === "ACTIVE");

  if (!employed && pathname !== "/record" && pathname !== "/privacy") {
    return <Redirect href="/(app)/record" />;
  }

  // Her household's plan can leave Pantry closed (lib/plan.ts). Open while the
  // plan is not known. The tab stays pressable either way: Pantry itself shows
  // the "not on the plan" screen.
  const pantryOnPlan = featureOpen("pantry", householdPlanQuery.data);

  const pill = pillMetrics(width);

  const tabOptions = (route: TabRoute) => {
    const look = (active: boolean) =>
      tabLook({ route, active, pantryOnPlan, hasHousehold: employed });
    const idle = look(false);
    const label = t(TABS[route].title);
    const reason = idle.a11yKey ? t(idle.a11yKey) : null;
    return {
      title: label,
      tabBarButtonTestID: `tab-${route}`,
      tabBarIconStyle: { width: pill.width, height: pill.height },
      tabBarIcon: ({ focused }: { focused: boolean }) => (
        <TabIcon name={TABS[route].icon} look={look(focused)} />
      ),
      // Five labels share the bar, so they grow with her font setting only up
      // to 1.15x: at 1.3x "Linggo ko" and "Record ko" were cut off.
      tabBarLabel: ({ focused, children }: { focused: boolean; children: string }) => {
        const now = look(focused);
        return (
          <Text
            style={[now.pill ? type.navLabelActive : type.navLabel, { color: now.color }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {children}
          </Text>
        );
      },
      ...(idle.pressable
        ? reason
          ? { tabBarAccessibilityLabel: `${label}, ${reason}` }
          : {}
        : {
            tabBarButton: (props: TabButtonProps) => (
              <LockedTab
                style={props.style}
                testID={`tab-${route}`}
                label={label}
                reason={reason ?? ""}
              >
                {props.children}
              </LockedTab>
            ),
          }),
    };
  };

  return (
    <Tabs
      // Back from another tab returns to Today before it leaves the app.
      // Between households Today sends her straight back to My Record, so
      // Back there just leaves (no loop between the two).
      backBehavior={employed ? "firstRoute" : "none"}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.sand },
        tabBarStyle: {
          backgroundColor: colors.cardCream,
          borderTopColor: colors.neutralTint,
          borderTopWidth: 1,
          height: pill.height + 28 + insets.bottom,
        },
      }}
    >
      <Tabs.Screen name="today" options={tabOptions("today")} />
      <Tabs.Screen name="week" options={tabOptions("week")} />
      <Tabs.Screen name="pantry" options={tabOptions("pantry")} />
      {/* Hidden for now (lib/hr-section.ts). Between households "record" is
          still where she joins the next one; it is just not a tab. */}
      <Tabs.Screen name="pay" options={HR_SECTION_ENABLED ? tabOptions("pay") : { href: null }} />
      <Tabs.Screen
        name="record"
        options={HR_SECTION_ENABLED ? tabOptions("record") : { href: null }}
      />
      {/* Opened from the account sheet; not a tab. */}
      <Tabs.Screen name="privacy" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  locked: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
