import { formatClockTime, formatTimeSpan } from "./format";
import { tr, trList } from "./i18n/instance";
import { monthsShort } from "./week";

const asDate = (iso: unknown): Date | null => {
  if (typeof iso !== "string" && typeof iso !== "number") return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const monthDay = (d: Date) =>
  tr("dates.monthDay", { month: monthsShort()[d.getMonth()], day: d.getDate() });

/** A saved note's line (reference page 10): "Nov 17 · 8:40 PM". "" for a date that isn't one. */
export function noteStamp(iso: unknown): string {
  const d = asDate(iso);
  if (!d) return "";
  return tr("today.stampLine", { date: monthDay(d), time: formatClockTime(d.toISOString()) });
}

/**
 * The task sheet's time chip (reference page 10): "Wed, Nov 18 · 9:00 AM – 10:30 AM",
 * the clock part as the task list writes it. "" for a date that isn't one.
 */
export function taskSheetLabel(iso: unknown, durationMinutes?: number | null): string {
  const d = asDate(iso);
  if (!d) return "";
  const day = tr("dates.weekdayMonthDay", {
    weekday: trList("dates.daysShort")[d.getDay()] ?? "",
    month: monthsShort()[d.getMonth()],
    day: d.getDate(),
  });
  const span = formatTimeSpan(
    d.toISOString(),
    typeof durationMinutes === "number" && durationMinutes > 0 ? durationMinutes : null,
  );
  return tr("today.stampLine", { date: day, time: span });
}
