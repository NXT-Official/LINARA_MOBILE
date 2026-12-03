import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { colors, fonts, radii, space, type } from "@/lib/theme";
import { formatClockTime } from "@/lib/format";
import { startOfToday, startOfTomorrow } from "@/lib/today";
import { taskChips } from "@/lib/task-chips";
import type { Workplaces } from "@/hooks/use-workplaces";
import { getTeamDay, type TeamDayTask } from "@/services/api/workplaces";

import { PlaceTag } from "./place-tag";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PressFeedback } from "@/components/ui/press-feedback";
import { Text } from "@/components/ui/text";
import { useT } from "@/lib/i18n/locale-context";

/**
 * "Ang team ko ngayon": what her teammates are on today, in every team she's
 * on or covers, so they can work it out between them. Read-only, and only
 * who, what, when, where and how far (team_day() returns nothing else).
 * Closed until she opens it; nothing at all if she's on no team.
 */
export function TeamDay({ places, helperId }: { places: Workplaces; helperId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const onTeam = places.workplaces.some((w) => w.teamId);
  const query = useQuery({
    queryKey: ["team-day", helperId],
    queryFn: () => getTeamDay(startOfToday(new Date()), startOfTomorrow(new Date())),
    enabled: open && onTeam,
    refetchInterval: open ? 60_000 : false,
  });
  if (!onTeam) return null;

  const tasks = (query.data ?? []).filter(
    (task) => places.house === "all" || task.householdId === places.house,
  );
  const byTeam = new Map<string, TeamDayTask[]>();
  for (const task of tasks) byTeam.set(task.teamName, [...(byTeam.get(task.teamName) ?? []), task]);

  return (
    <Card testID="team-day" style={styles.card}>
      <PressFeedback
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={t("today.angTeamKoNgayon")}
        accessibilityState={{ expanded: open }}
        style={styles.header}
      >
        <View style={styles.tile} importantForAccessibility="no-hide-descendants">
          <Ionicons name="people-outline" size={16} color={colors.headerGreen} />
        </View>
        <Text style={[type.cardTitle, styles.title]}>{t("today.angTeamKoNgayon")}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedInk} />
      </PressFeedback>
      {open ? (
        <View style={styles.body}>
          {query.isLoading ? (
            <ActivityIndicator color={colors.headerGreen} />
          ) : query.isError ? (
            <Text style={[type.body, styles.muted]}>{t("today.hindiMaLoadNgayonSubukan")}</Text>
          ) : tasks.length === 0 ? (
            <Text style={[type.body, styles.muted]}>{t("today.walaPangTaskAngTeam")}</Text>
          ) : (
            [...byTeam.entries()].map(([team, list]) => (
              <View key={team} style={styles.group}>
                <Text style={[type.cardLabel, styles.team]}>{team}</Text>
                {list.map((task, i) => (
                  <View key={task.id} style={[styles.row, i > 0 && styles.divider]}>
                    <View style={styles.body2}>
                      <Text style={styles.time}>{formatClockTime(task.scheduledStart)}</Text>
                      <Text
                        style={[type.item, styles.taskTitle, task.status === "done" && styles.done]}
                        numberOfLines={2}
                      >
                        {task.helperName}: {task.title}
                      </Text>
                      <PlaceTag
                        places={places}
                        householdId={task.householdId}
                        from={task.from}
                        to={task.to}
                      />
                    </View>
                    {taskChips(task.status).map((c) => (
                      <Chip key={c.key} variant={c.variant} label={t(c.key)} small />
                    ))}
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      ) : null}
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
  title: { flex: 1, color: colors.ink },
  body: { gap: 12, paddingHorizontal: space.cardPadding + 2, paddingBottom: space.cardPadding + 2 },
  muted: { color: colors.mutedInk },
  group: { gap: 4 },
  team: { color: colors.mutedInk },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: colors.neutralTint },
  body2: { flex: 1, gap: 2 },
  time: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 18, color: colors.faint },
  taskTitle: { color: colors.ink },
  done: { color: colors.faint, textDecorationLine: "line-through" },
});
