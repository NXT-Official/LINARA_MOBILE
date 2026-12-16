/**
 * What one row of the Time off card says and offers (member reference, page
 * 10): a status line, a chip beside the title, and which button sits on the
 * right. Pure, so every edge (no rest owed, a request waiting, a bad date) is
 * tested; the card only draws what this returns. Advisory like the forms: the
 * server is the authority on what can actually be requested.
 */

export type TimeOffKind = "dayOff" | "leave";

/** "request" green, "off" grey and not pressable, "pending" opens what is waiting. */
export type TimeOffButton = "request" | "off" | "pending";
export type TimeOffChip = "waiting" | "approved" | "declined" | "confirm" | null;

export type TimeOffStatusKey =
  | "pay.timeoffNothing"
  | "pay.timeoffCanAsk"
  | "pay.timeoffWaiting"
  | "pay.timeoffToConfirm"
  | "pay.timeoffApproved"
  | "pay.timeoffDeclined"
  | "pay.timeoffSilOpen"
  | "pay.silStarts"
  | "pay.silLeft"
  | "pay.angSilAyPagkataposNg";

export interface TimeOffRowInput {
  kind: TimeOffKind;
  /** Day off: what she can still ask for (balance minus what is waiting), in hours. */
  restOwedHours?: number | null;
  /** How many of her requests are waiting for the manager (a boolean counts as 1). */
  pending?: number | boolean | null;
  /** Leave the manager recorded for her that she has not answered yet. */
  toConfirm?: number | boolean | null;
  /** Leave: her first anniversary, YYYY-MM-DD. */
  eligibleFrom?: string | null;
  /** Leave: the last day of her current SIL year, YYYY-MM-DD, once eligible. */
  silYearEnd?: string | null;
  silDays?: number | null;
  /** The household's date from Postgres, YYYY-MM-DD, never the phone's. */
  today?: string | null;
  /** The next approved or declined request that has not ended; `dates` is its label. */
  decided?: { status: "approved" | "declined"; dates: string } | null;
}

export interface TimeOffRowState {
  statusKey: TimeOffStatusKey;
  /** `minutes` (whole), `dates` (label), or `date` (ISO, for the card to format) with `days` and `count`. */
  statusParams: Record<string, string | number>;
  button: TimeOffButton;
  chip: TimeOffChip;
}

/** The most hours shown: stops a corrupt balance printing an absurd number. */
const MAX_HOURS = 99_999;

const count = (n: unknown): number =>
  typeof n === "boolean" ? Number(n) : typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;

/** A real calendar date written YYYY-MM-DD (2026-02-30 and "soon" are not). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return (
    d.getUTCFullYear() === Number(m[1]) &&
    d.getUTCMonth() === Number(m[2]) - 1 &&
    d.getUTCDate() === Number(m[3])
  );
}

/** Whole minutes she can still ask for, from hours: junk, negative and under a minute are 0. */
function askableMinutes(hours: unknown): number {
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours <= 0) {
    return 0;
  }
  // The small nudge keeps 1/60 h from rounding down to 0 minutes.
  return Math.floor(Math.min(hours, MAX_HOURS) * 60 + 1e-6);
}

export function timeOffRow(input: TimeOffRowInput): TimeOffRowState {
  const waiting = count(input.pending) > 0;
  const minutes = input.kind === "dayOff" ? askableMinutes(input.restOwedHours) : 0;
  // Leave can always be asked for: unpaid and in-kind leave need no SIL.
  const canAsk = input.kind === "leave" || minutes >= 1;
  const askButton: TimeOffButton = canAsk ? "request" : "off";

  if (input.kind === "leave" && count(input.toConfirm) > 0) {
    return {
      statusKey: "pay.timeoffToConfirm",
      statusParams: {},
      button: "pending",
      chip: "confirm",
    };
  }
  if (waiting) {
    return {
      statusKey: "pay.timeoffWaiting",
      statusParams: {},
      button: "pending",
      chip: "waiting",
    };
  }
  if (input.decided) {
    const approved = input.decided.status === "approved";
    return {
      statusKey: approved ? "pay.timeoffApproved" : "pay.timeoffDeclined",
      statusParams: { dates: input.decided.dates },
      button: askButton,
      chip: approved ? "approved" : "declined",
    };
  }

  if (input.kind === "dayOff") {
    return minutes >= 1
      ? { statusKey: "pay.timeoffCanAsk", statusParams: { minutes }, button: "request", chip: null }
      : { statusKey: "pay.timeoffNothing", statusParams: {}, button: "off", chip: null };
  }

  if (isIsoDate(input.silYearEnd)) {
    const days = Math.floor(count(input.silDays));
    return {
      statusKey: "pay.silLeft",
      statusParams: { days, count: days, date: input.silYearEnd },
      button: "request",
      chip: null,
    };
  }
  if (isIsoDate(input.eligibleFrom)) {
    const started = isIsoDate(input.today) && input.eligibleFrom <= input.today;
    return started
      ? { statusKey: "pay.timeoffSilOpen", statusParams: {}, button: "request", chip: null }
      : {
          statusKey: "pay.silStarts",
          statusParams: { date: input.eligibleFrom },
          button: "request",
          chip: null,
        };
  }
  return { statusKey: "pay.angSilAyPagkataposNg", statusParams: {}, button: "request", chip: null };
}

/**
 * The approved or declined request still ahead of her (ends today or later),
 * earliest first: the row shows its chip until the day has passed. Pending
 * and cancelled ones never count. Null for a bad `today` or bad dates.
 */
export function nextUpcomingDecided<T extends { status: string; endDate: string }>(
  requests: readonly T[],
  today: string | null | undefined,
): T | null {
  if (!isIsoDate(today)) return null;
  let best: T | null = null;
  for (const r of requests) {
    if (r.status !== "approved" && r.status !== "declined") continue;
    if (!isIsoDate(r.endDate) || r.endDate < today) continue;
    if (best === null || r.endDate < best.endDate) best = r;
  }
  return best;
}
