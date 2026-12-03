import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useT } from "@/lib/i18n/locale-context";

/** "No tasks yet" (member reference page 6): the sage tick, one accent word, two short lines, in one white card. */
export function NoTasksCard() {
  const t = useT();
  return (
    <Card testID="no-tasks">
      <EmptyState
        heading={t("today.emptyHeading")}
        accent={t("today.emptyAccent")}
        lines={[t("today.emptyLine1"), t("today.emptyLine2")]}
      />
    </Card>
  );
}
