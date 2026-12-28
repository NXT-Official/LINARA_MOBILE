import { isWeeklyRestDay } from "./hr-section";
import { toIsoDate } from "./datetime-fields";
import { startOfToday } from "./today";
import { tr, trList } from "./i18n/instance";

/**
 * Sunday-first day names, matching Date.getDay() and
 * helper_profiles.weekly_rest_day, in the language she's using now
 * (locales/<lang>/dates.json). The lists stay Sunday-first because they are
 * indexed by getDay() all over the app; My week shows the grid Monday-first
 * through `mondayFirst`.
 */
export const dayNames = (): string[] => trList("dates.days");
/** Short month names ("Okt"), in the current language. */
export const monthsShort = (): string[] => trList("dates.monthsShort");
/** Full month names ("Oktubre"), in the current language. */
export const monthNames = (): string[] => trList("dates.monthsLong");
/** "Okt 8", in the current language's order. */
export const monthDay = (d: Date): string =>
  tr("dates.monthDay", { month: monthsShort()[d.getMonth()], day: d.getDate() });

export interface WeekTicket {
  id: string;
  title: string;
  status: "todo" | "in_progress" | "done" | "blocked" | "cancelled";
  scheduledStart: string;
}

/** A day off she asked for or was given (rest_off_requests), as My Week shows it. */
export interface WeekTimeOff {
  id: string;
  /** YYYY-MM-DD. */
  restDate: string;
  /** "HH:MM:SS" as returned by Postgres TIME columns. */
  startTime: string;
  endTime: string;
  status: "pending" | "approved" | "declined" | "cancelled";
}

/** Whole-day leave (leave_requests), as My Week shows it. */
export interface WeekLeave {
  id: string;
  kind: "sil" | "in_kind" | "unpaid" | "extra_paid";
  /** YYYY-MM-DD, inclusive. */
  startDate: string;
  endDate: string;
  status: "pending" | "approved" | "declined" | "cancelled";
}

export interface WeekDay<T extends WeekTicket = WeekTicket> {
  /** Local midnight of this day. */
  date: Date;
  /** "Miyerkules, Set 30" */
  label: string;
  isToday: boolean;
  isPast: boolean;
  isRestDay: boolean;
  tickets: T[];
  /** Approved and still-waiting days off; declined and cancelled ones aren't shown. */
  timeOff: WeekTimeOff[];
  /** Approved and still-waiting leave covering this day. */
  leave: WeekLeave[];
}

export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** A Sunday-first list of seven (names, short names) turned Monday-first. */
export function mondayFirst<T>(sundayFirst: readonly T[]): T[] {
  if (sundayFirst.length !== 7) return [...sundayFirst];
  return [...sundayFirst.slice(1), sundayFirst[0]];
}

/** 0 for Monday .. 6 for Sunday. */
const mondayIndex = (d: Date) => (d.getDay() + 6) % 7;

/** Local midnight of the Monday on or before `d`. */
export const startOfWeek = (d: Date): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() - mondayIndex(d));

/** The Monday `offset` weeks from the week containing `today`. */
export const weekStartFromOffset = (today: Date, offset: number): Date =>
  addDays(startOfWeek(today), 7 * offset);

/** The month `offset` months from the one containing `today` (month 0-11). */
export function monthFromOffset(today: Date, offset: number): { year: number; month: number } {
  // Anchored on the 1st so Jan 31 + 1 month is February, not March 3rd.
  const d = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export interface CivilDate {
  year: number;
  /** 0-11, like Date.getMonth(). */
  month: number;
  day: number;
}

const formatters = new Map<string, Intl.DateTimeFormat | null>();
function formatterFor(tz: string): Intl.DateTimeFormat | null {
  if (formatters.has(tz)) return formatters.get(tz) ?? null;
  let f: Intl.DateTimeFormat | null = null;
  try {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
  } catch {
    f = null; // unknown zone name: callers fall back to the device clock
  }
  formatters.set(tz, f);
  return f;
}

interface Wall extends CivilDate {
  hour: number;
  minute: number;
}

function wallClock(instant: Date | number, tz?: string | null): Wall | null {
  const ms = instant instanceof Date ? instant.getTime() : instant;
  if (!Number.isFinite(ms)) return null;
  const f = tz && tz.trim() ? formatterFor(tz.trim()) : null;
  if (!f) {
    const d = new Date(ms);
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      day: d.getDate(),
      hour: d.getHours(),
      minute: d.getMinutes(),
    };
  }
  const part = (type: string) =>
    Number(f.formatToParts(new Date(ms)).find((p) => p.type === type)?.value);
  const wall = {
    year: part("year"),
    month: part("month") - 1,
    day: part("day"),
    hour: part("hour") % 24,
    minute: part("minute"),
  };
  return Object.values(wall).every(Number.isFinite) ? wall : null;
}

/**
 * The calendar day an instant falls on in the household's zone (the
 * household's clock decides "today", whatever zone the phone is in). A missing
 * or unknown zone falls back to the phone's own clock; an unreadable instant
 * gives null.
 */
export function civilDateIn(instant: Date | number, tz?: string | null): CivilDate | null {
  const w = wallClock(instant, tz);
  return w ? { year: w.year, month: w.month, day: w.day } : null;
}

/** The household's wall-clock time of an instant (hour 0-23). */
export function civilTimeIn(
  instant: Date | number,
  tz?: string | null,
): { hour: number; minute: number } | null {
  const w = wallClock(instant, tz);
  return w ? { hour: w.hour, minute: w.minute } : null;
}

/** Local midnight carrying the household's calendar day for `now`. */
export function householdToday(now: Date, tz?: string | null): Date {
  const c = civilDateIn(now, tz) ?? civilDateIn(new Date(), null);
  return new Date(c!.year, c!.month, c!.day);
}

/**
 * `count` days from `start` (local midnight): which is her rest day, the
 * tickets scheduled on each (in time order), and her days off. Every day shows
 * up, including empty ones and the rest day: the concept doc asks that a
 * predictable week read as "her reliable week, not a list of orders".
 */
export function buildDays<T extends WeekTicket>(
  start: Date,
  count: number,
  now: Date,
  weeklyRestDay: number,
  tickets: T[],
  timeOff: WeekTimeOff[] = [],
  leave: WeekLeave[] = [],
  timeZone?: string | null,
): WeekDay<T>[] {
  const todayIso = toIsoDate(householdToday(now, timeZone));
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(start, i);
    const iso = toIsoDate(date);
    const inDay = tickets
      .filter((t) => {
        const c = civilDateIn(Date.parse(t.scheduledStart), timeZone);
        return c !== null && toIsoDate(new Date(c.year, c.month, c.day)) === iso;
      })
      .sort((a, b) => Date.parse(a.scheduledStart) - Date.parse(b.scheduledStart));
    return {
      date,
      label: tr("dates.weekdayMonthDay", {
        weekday: dayNames()[date.getDay()],
        month: monthsShort()[date.getMonth()],
        day: date.getDate(),
      }),
      isToday: iso === todayIso,
      isPast: iso < todayIso,
      isRestDay: isWeeklyRestDay(date, weeklyRestDay),
      tickets: inDay,
      timeOff: timeOff
        .filter((o) => o.restDate === iso && (o.status === "approved" || o.status === "pending"))
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
      leave: leave.filter(
        (l) =>
          l.startDate <= iso &&
          iso <= l.endDate &&
          (l.status === "approved" || l.status === "pending"),
      ),
    };
  });
}

/** Her next seven days, today first. */
export function buildWeek<T extends WeekTicket>(
  now: Date,
  weeklyRestDay: number,
  tickets: T[],
  timeOff: WeekTimeOff[] = [],
  leave: WeekLeave[] = [],
): WeekDay<T>[] {
  return buildDays(startOfToday(now), 7, now, weeklyRestDay, tickets, timeOff, leave);
}

/** The Monday on or before the 1st, through the Sunday on or after the last day. */
export function monthRange(year: number, month: number): { start: Date; count: number } {
  const first = new Date(year, month, 1);
  const start = addDays(first, -mondayIndex(first));
  const last = new Date(year, month + 1, 0);
  const end = addDays(last, 6 - mondayIndex(last));
  const count = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  return { start, count };
}

export type DayRowKind = "plain" | "today" | "rest" | "off";

/**
 * How a My week row is dressed: a rest day is apricot (even when it is also
 * today), an approved day off or leave is apricot too, today is sage, the rest
 * plain. Requests still waiting do not change the row.
 */
export function dayRowKind(
  day: Pick<WeekDay, "isToday" | "isRestDay" | "timeOff" | "leave">,
): DayRowKind {
  if (day.isRestDay) return "rest";
  if (
    day.timeOff.some((o) => o.status === "approved") ||
    day.leave.some((l) => l.status === "approved")
  )
    return "off";
  return day.isToday ? "today" : "plain";
}

/** "Okt 1 – Okt 7". */
export function rangeLabel(start: Date, count: number): string {
  const end = addDays(start, count - 1);
  return tr("dates.range", { from: monthDay(start), to: monthDay(end) });
}
