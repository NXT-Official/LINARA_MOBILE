import type { TodayLayout } from "@/hooks/use-today-layout";
import { SegmentedSwitch, type SegmentedOption } from "@/components/ui/segmented-switch";
import { useT } from "@/lib/i18n/locale-context";

/**
 * `testID` is for the QA flows. SegmentedSwitch draws it on each option once
 * its option type carries one (components/ui/segmented-switch.tsx: pass
 * `testID={o.testID}` to Segment); until then only the group has an id.
 */
type Option = SegmentedOption<TodayLayout> & { testID: string };

/**
 * Her choice of how Today shows the day (member reference page 9, "View
 * switch"): Focus, List, Timeline. The keys stay focus / list / timeline, so the
 * choice she saved before still applies.
 */
export function LayoutSwitch({
  value,
  onChange,
}: {
  value: TodayLayout;
  onChange: (next: TodayLayout) => void;
}) {
  const t = useT();
  const options: Option[] = [
    { key: "focus", label: t("layout.focus"), testID: "view-focus" },
    { key: "list", label: t("layout.list"), testID: "view-list" },
    { key: "timeline", label: t("layout.timeline"), testID: "view-hours" },
  ];
  return (
    <SegmentedSwitch
      testID="view-switch"
      options={options}
      value={value}
      onChange={onChange}
      accessibilityLabel={t("today.ayosNgNgayon")}
    />
  );
}
