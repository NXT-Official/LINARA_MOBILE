/**
 * Task photos (contract: documentation/specs/task-photos-contract.md). How many
 * and for how long is the household's plan (ticket_photo_rule).
 * Pure rules only: the countdown, the paths, the limit and how a server
 * refusal reads. No React Native, no Supabase, so vitest can attack it.
 */

/** Days a photo is kept when the server gives no delete date. */
export const TASK_PHOTO_DAYS = 7;
/** Photos someone may add to a task when the server has no plan rule yet. */
export const TASK_PHOTO_LIMIT = 5;

const DAY_MS = 24 * 60 * 60 * 1000;

/** What the household's plan allows. `perTask` 0: no photos on this plan. */
export interface PhotoRule {
  perTask: number;
  keepDays: number;
}
export const DEFAULT_PHOTO_RULE: PhotoRule = {
  perTask: TASK_PHOTO_LIMIT,
  keepDays: TASK_PHOTO_DAYS,
};

/** The rule from the server's answer; null when it isn't one. */
export function photoRule(value: unknown): PhotoRule | null {
  if (!value || typeof value !== "object") return null;
  const { perTask, keepDays } = value as Record<string, unknown>;
  if (!Number.isInteger(perTask) || (perTask as number) < 0) return null;
  if (!Number.isInteger(keepDays) || (keepDays as number) < 1) return null;
  return { perTask: perTask as number, keepDays: keepDays as number };
}

/** Days this photo is kept, from its own delete date; 7 for one without. */
function keptDays(created: number, expiresAtIso?: string | null): number {
  const days = Math.round((Date.parse(expiresAtIso ?? "") - created) / DAY_MS);
  return days >= 1 ? days : TASK_PHOTO_DAYS;
}

/**
 * Whole days left before the nightly purge: ceil((created + days kept - now) / 1 day),
 * never below 0 and never above the days it is kept. Pure milliseconds, so a daylight-saving
 * change cannot shift it. A date that cannot be read, or a junk clock, gives 0:
 * the safe thing to tell her is "save it now". A phone clock behind the server
 * would read as more than that, so it is capped.
 */
export function daysLeft(
  createdAtIso: string | null | undefined,
  nowMs: number,
  expiresAtIso?: string | null,
): number {
  if (typeof createdAtIso !== "string" || createdAtIso.trim() === "") return 0;
  const created = Date.parse(createdAtIso);
  if (!Number.isFinite(created) || !Number.isFinite(nowMs)) return 0;
  const kept = keptDays(created, expiresAtIso);
  const left = Math.ceil((created + kept * DAY_MS - nowMs) / DAY_MS);
  return Math.min(kept, Math.max(0, left));
}

export type CountdownKind = "many" | "tomorrow" | "today";

/** Which line of copy a countdown uses: "in {count} days", "tomorrow" or "today". */
export function countdownKey(days: number): CountdownKind {
  if (!Number.isFinite(days) || days <= 0) return "today";
  if (days <= 1) return "tomorrow";
  return "many";
}

export type AddBlock = "offline" | "limit" | "busy";

/** Why the add control is off, or null when she can add. Offline first, then full, then busy. */
export function addBlockReason(input: {
  online: boolean;
  addedCount: number;
  busy: boolean;
  max?: number;
}): AddBlock | null {
  if (!input.online) return "offline";
  // A count we cannot trust blocks rather than lets one too many reach the server.
  const max = input.max ?? TASK_PHOTO_LIMIT;
  if (!Number.isFinite(input.addedCount) || !(input.addedCount < max)) return "limit";
  if (input.busy) return "busy";
  return null;
}

export function canAddPhoto(input: {
  online: boolean;
  addedCount: number;
  busy: boolean;
  max?: number;
}): boolean {
  return addBlockReason(input) === null;
}

/** An id or suffix that cannot climb out of the task's folder or collide with a thumbnail. */
const SAFE_ID = /^[A-Za-z0-9_-]+$/;

/**
 * "<household>/tickets/<ticket>-<suffix>.jpg": the same shape the completion
 * photo already uses (services/media-upload.ts, app/(app)/today.tsx), and the
 * only shape the server accepts for this task. Throws on anything else.
 */
export function photoPath(householdId: string, ticketId: string, suffix: string): string {
  for (const part of [householdId, ticketId, suffix]) {
    if (typeof part !== "string" || !SAFE_ID.test(part)) {
      throw new Error("Not a safe photo path part.");
    }
  }
  return `${householdId}/tickets/${ticketId}-${suffix}.jpg`;
}

/**
 * A suffix for a new photo: the time plus a few random characters, so two
 * photos picked in the same millisecond (a double tap) never share a path.
 */
export function photoSuffix(nowMs: number, random: number): string {
  const time = Number.isFinite(nowMs) ? Math.max(0, Math.floor(nowMs)) : 0;
  const r = Number.isFinite(random) ? Math.min(0.999999, Math.max(0, random)) : 0;
  return `${time}-${Math.floor(r * 36 ** 5)
    .toString(36)
    .padStart(5, "0")}`;
}

/** "<dir>/<name>.jpg" -> "<dir>/<name>.thumb.jpg", as evidenceThumbPath in services/media-upload.ts. */
export function thumbPath(path: string): string {
  if (/\.thumb\.jpg$/i.test(path)) return path;
  return path.replace(/\.jpe?g$/i, "") + ".thumb.jpg";
}

/** Newest first. A date that cannot be read goes last. Equal times keep their order. Returns a copy. */
export function sortPhotos<T extends { createdAt: string }>(photos: readonly T[]): T[] {
  const time = (p: T) => {
    const n = Date.parse(p.createdAt);
    return Number.isFinite(n) ? n : Number.NEGATIVE_INFINITY;
  };
  return photos
    .map((photo, index) => ({ photo, index, at: time(photo) }))
    .sort((a, b) => (a.at === b.at ? a.index - b.index : b.at - a.at))
    .map((x) => x.photo);
}

export type PhotoRefusal = "limit" | "path" | "plan";

/**
 * The server's refusal of an insert, from its text and hint
 * (`ticket_photos_plan`: no photos on this plan; `ticket_photos_limit`: full; `ticket_photos_path`: a path that is
 * not this task's). Null for any other error. When both show, the limit wins:
 * it is the one she can act on.
 */
export function photoRefusal(errorText: string | null | undefined): PhotoRefusal | null {
  if (typeof errorText !== "string") return null;
  if (/ticket_photos_limit/i.test(errorText)) return "limit";
  if (/ticket_photos_plan/i.test(errorText)) return "plan";
  if (/ticket_photos_path/i.test(errorText)) return "path";
  return null;
}

/**
 * The photos table is not on this database yet (an app build can outlive the
 * server change): the list shows nothing instead of an error. Only the
 * missing-table errors count, so a real outage is still an error.
 */
export function isPhotosTableMissing(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return (
    /ticket_photos/i.test(error.message ?? "") &&
    /does not exist|could not find/i.test(error.message ?? "")
  );
}
