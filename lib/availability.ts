import { isWeeklyRestDay } from "./hr-section";
import { toIsoDate } from "./datetime-fields";

/**
 * Rosa's live reachability, mirroring the web dashboard's model (see
 * ../LINARA/src/features/availability/hooks/use-availability.ts) but scoped
 * to the single daily shift the mobile client actually has --
 * `helper_profiles.shift_start` / `shift_end` / `weekly_rest_day` -- not the
 * manager's full weekly schedule store, which this app never reads.
 */
export type RosaAvailabilityStatus = {
  status: "on_shift" | "available" | "off";
  until: number | null;
  quiet: boolean;
  restDay: boolean;
  /** Inside a day off a manager approved (rest_off_requests). */
  timeOff?: boolean;
};

/**
 * An approved day off: one date and a window. Mirrors the web's TimeOff
 * (../LINARA/src/features/shifts/time-off.ts) so both sides agree she's off
 * (../LINARA/KNOWN_GAPS.md O19).
 */
export interface TimeOffWindow {
  /** YYYY-MM-DD. */
  restDate: string;
  /** "HH:MM:SS" as returned by Postgres TIME columns. */
  startTime: string;
  endTime: string;
}

export interface ShiftWindow {
  /** "HH:MM:SS" as returned by Postgres TIME columns. */
  shiftStart: string;
  shiftEnd: string;
  /** 0 = Sunday, matching helper_profiles.weekly_rest_day. */
  weeklyRestDay: number;
  /**
   * The protected mid-shift break (`helper_profiles.break_start`/`break_end`,
   * added by ../LINARA/supabase/add-shift-break-columns.sql). Both null when
   * the household hasn't set one. Time inside this window is NOT on-shift --
   * it's exactly the "on a break" friction trigger from plan.md's After-Hours
   * Friction Gating section, and the manager dashboard's `isMinuteInShift`
   * (../LINARA/src/features/shifts/shift.utils.ts) excludes it too. Keep the
   * two in step: if they disagree, the manager sees a break the helper's own
   * device doesn't, and the Ledger's `rest_break` pay classification follows
   * the manager's view.
   */
  breakStart?: string | null;
  breakEnd?: string | null;
}

export type ManualAvailability = {
  manual: "available" | "off";
  availableUntil: number | null;
};

export const OFF_AVAILABILITY: ManualAvailability = { manual: "off", availableUntil: null };

// Overnight quiet-hours window (hard-off unless emergency), matching
// ../LINARA/src/features/availability/availability.constants.ts.
const QUIET_START_HOUR = 22;
const QUIET_END_HOUR = 6;

function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Approved time off is off even mid-shift. Her own Available opt-in still
 * wins, because she set it, but she's not on shift then: it's her time.
 */
export function deriveRosaStatus(
  nowTs: number,
  shift: ShiftWindow,
  manual: ManualAvailability,
  timeOff: TimeOffWindow[] = [],
): RosaAvailabilityStatus {
  const now = new Date(nowTs);
  const hour = now.getHours();
  const isRestDay = isWeeklyRestDay(now, shift.weeklyRestDay);
  const isQuiet = hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;

  if (isQuiet) {
    return { status: "off", until: null, quiet: true, restDay: isRestDay };
  }

  const minutes = minutesOfDay(now);
  const onBreak =
    Boolean(shift.breakStart && shift.breakEnd) &&
    minutes >= parseTimeToMinutes(shift.breakStart as string) &&
    minutes < parseTimeToMinutes(shift.breakEnd as string);
  const today = toIsoDate(now);
  const inTimeOff = timeOff.some(
    (o) =>
      o.restDate === today &&
      minutes >= parseTimeToMinutes(o.startTime) &&
      minutes < parseTimeToMinutes(o.endTime),
  );
  const optedIn =
    manual.manual === "available" && !!manual.availableUntil && manual.availableUntil > nowTs;
  if (inTimeOff && !optedIn) {
    return { status: "off", until: null, quiet: false, restDay: isRestDay, timeOff: true };
  }
  const onShift =
    !inTimeOff &&
    !isRestDay &&
    !onBreak &&
    minutes >= parseTimeToMinutes(shift.shiftStart) &&
    minutes < parseTimeToMinutes(shift.shiftEnd);

  if (onShift) {
    return { status: "on_shift", until: null, quiet: false, restDay: false };
  }
  if (optedIn) {
    return { status: "available", until: manual.availableUntil, quiet: false, restDay: isRestDay };
  }
  return { status: "off", until: null, quiet: false, restDay: isRestDay };
}

/** The one length of "Available?": the longest the old buttons offered. */
export const AVAILABLE_HOURS = 2;

export interface AvailabilitySwitchInput {
  status: RosaAvailabilityStatus["status"];
  /** When the opt-in ends (ms). Junk or missing never turns the switch on. */
  until?: number | null;
  now: number;
  /** A change is being saved. */
  busy: boolean;
  /** Overnight quiet hours: she can't opt in. */
  quiet?: boolean;
  /** Inside an approved day off. */
  timeOff?: boolean;
}

export interface AvailabilitySwitchView {
  value: boolean;
  /** On shift: locked on. Busy is separate, so the switch can show it. */
  disabled: boolean;
  busy: boolean;
  /** Accessibility hint for the switch itself (on shift: why it is locked). */
  hintKey: "today.availableOnShiftHint" | null;
  /** The visible line under the "Turn on..." text, when a rule applies. */
  noteKey: "today.hindiPuwedengMagAvailableSa" | "today.dayOffMoNgayonAprobado" | null;
  /** The end time to show ("On until 3:40 PM"), only while she is available. */
  untilLabelInput: number | null;
}

const isTime = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/**
 * What the "Available?" switch shows (member reference page 6). On shift it is
 * on and locked. Off shift it is on only while her opt-in has not ended: the
 * same `until > now` rule as deriveRosaStatus, so an end time that is now, in
 * the past, missing or not a number reads as off. Quiet hours and an approved
 * day off add the existing message; they do not lock the switch (turning on is
 * refused when she taps, see availabilityTap).
 */
export function availabilitySwitch(input: AvailabilitySwitchInput): AvailabilitySwitchView {
  const busy = Boolean(input.busy);
  if (input.status === "on_shift") {
    return {
      value: true,
      disabled: true,
      busy,
      hintKey: "today.availableOnShiftHint",
      noteKey: null,
      untilLabelInput: null,
    };
  }
  const on =
    input.status === "available" &&
    isTime(input.until) &&
    isTime(input.now) &&
    input.until > input.now;
  return {
    value: on,
    disabled: false,
    busy,
    hintKey: null,
    noteKey: input.quiet
      ? "today.hindiPuwedengMagAvailableSa"
      : input.timeOff
        ? "today.dayOffMoNgayonAprobado"
        : null,
    untilLabelInput: on ? (input.until as number) : null,
  };
}

/** The value to draw: her tap shows at once (`pending`), on shift always reads on. */
export function shownSwitchValue(view: AvailabilitySwitchView, pending: boolean | null): boolean {
  if (view.disabled) return view.value;
  return pending ?? view.value;
}

/**
 * What a tap on the switch does. A tap while a change is saving, on shift, for
 * what it already is, or before her profile has loaded does nothing; quiet
 * hours refuse turning on (the message shows) but never turning off.
 */
export function availabilityTap(input: {
  value: boolean;
  next: boolean;
  onShift: boolean;
  quiet: boolean;
  busy: boolean;
  hasHelper: boolean;
}): "on" | "off" | "refuse_quiet" | "ignore" {
  if (input.busy || input.onShift || !input.hasHelper || input.next === input.value) {
    return "ignore";
  }
  if (input.next) return input.quiet ? "refuse_quiet" : "on";
  return "off";
}

/**
 * The one visible line under "Available?". On shift the switch is on and
 * locked, so the line says why instead of asking her to turn it on (phone QA
 * 2026-12-04: the reason was only in the screen-reader hint).
 */
export function availabilityLineKey(
  view: AvailabilitySwitchView,
): "today.availableOnShiftHint" | "today.availableHint" {
  return view.hintKey ?? "today.availableHint";
}
