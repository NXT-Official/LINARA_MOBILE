/**
 * Everything HR in the client app is hidden (the client's decision,
 * 2026-12-28: it needs proper legal documents first): My pay, My record, the
 * wage on an invite, GCash or Maya details, leave and day off requests, rest
 * owed, notice and, since the client's follow-up the same day, the weekly rest
 * day. Records already saved are kept; nothing is deleted. Hours and shifts
 * have their own switch (lib/shift-section.ts), off too. Same switch as
 * ../LINARA/src/lib/hr-section.ts: change both together.
 */
export const HR_SECTION_ENABLED: boolean = false;

/**
 * Whether `date` is her weekly rest day (0 = Sunday). Never while HR is
 * hidden: every day is then an ordinary shift day.
 */
export function isWeeklyRestDay(date: Date, weeklyRestDay: number): boolean {
  return HR_SECTION_ENABLED && date.getDay() === weeklyRestDay;
}
