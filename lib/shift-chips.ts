import { HR_SECTION_ENABLED } from "./hr-section";
import { formatShiftTime } from "./format";
import { SHIFT_SECTION_ENABLED } from "./shift-section";
import { tr } from "./i18n/instance";
import { dayNames } from "./week";

const TIME = /^\d{1,2}:\d{2}(:\d{2})?$/;
const valid = (t: unknown): t is string => {
  if (typeof t !== "string" || !TIME.test(t)) return false;
  const [h, m] = t.split(":").map(Number);
  return h >= 0 && h <= 24 && m >= 0 && m <= 59;
};

/** "7 AM", "7:30 AM": the shared clock text without ":00" when the minutes are zero. */
export function shortShiftTime(time: string): string {
  const full = formatShiftTime(time);
  return Number(time.split(":")[1]) === 0 ? full.replace(":00", "") : full;
}

/** "7 AM – 7 PM" for the header's hours chip; null when either end is missing or not a time, or while shifts are hidden. */
export function shiftHoursLabel(start: unknown, end: unknown): string | null {
  if (!SHIFT_SECTION_ENABLED || !valid(start) || !valid(end)) return null;
  return tr("dates.range", { from: shortShiftTime(start), to: shortShiftTime(end) });
}

/** "Rest day: Sunday" for the second chip; null when the day is not 0 (Sunday) to 6, or while HR is hidden. */
export function restDayLabel(day: unknown): string | null {
  if (!HR_SECTION_ENABLED) return null;
  if (typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 6) return null;
  const name = dayNames()[day];
  return name ? tr("today.restDayChip", { day: name }) : null;
}
