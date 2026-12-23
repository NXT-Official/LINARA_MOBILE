import { supabase } from "@/services/supabase";
import { HOUSEHOLD_EVIDENCE_BUCKET, uploadEvidenceImage } from "@/services/media-upload";
import {
  DEFAULT_PHOTO_RULE,
  isPhotosTableMissing,
  photoPath,
  photoRefusal,
  photoRule,
  photoSuffix,
  sortPhotos,
  thumbPath,
  type PhotoRefusal,
  type PhotoRule,
} from "@/lib/task-photos";

/**
 * Photos on a task (documentation/specs/task-photos-contract.md;
 * the table is public.ticket_photos from ../LINARA/supabase/add-task-photos.sql).
 * The generated database types are protected, so the row is typed by hand here.
 */
interface TicketPhotoRow {
  id: string;
  ticket_id: string;
  storage_path: string;
  uploaded_by: string | null;
  uploader_name: string | null;
  source: "added" | "completion" | null;
  created_at: string;
  /** Not there before the server's add-plan-photos-and-limits.sql. */
  expires_at?: string | null;
}

export interface TicketPhoto {
  id: string;
  ticketId: string;
  /** Object in the household-evidence bucket. */
  path: string;
  uploadedBy: string | null;
  uploaderName: string | null;
  /** 'completion' mirrors the finished-work photo; it does not count toward the limit. */
  source: "added" | "completion";
  createdAt: string;
  /** When it is deleted; null means 7 days after createdAt. */
  expiresAt: string | null;
  /** Short-lived URL of the small copy (or of the full photo when it has no thumbnail). */
  thumbUrl: string;
}

/** `available` is false when the photos table is not on this database yet: show nothing at all. */
export interface TicketPhotoList {
  available: boolean;
  photos: TicketPhoto[];
}

/** Same 15-minute window as every other evidence read (media-upload.ts, the web). */
const SIGNED_URL_SECONDS = 900;

/**
 * How many photos this task's household may add, by its plan. A server without
 * the rule yet gives the old 5 for 7 days; any other failure throws, so the
 * last answer stays on screen. The server decides on every add regardless.
 */
export async function getTicketPhotoRule(ticketId: string): Promise<PhotoRule> {
  const { data, error } = await supabase.rpc(
    "ticket_photo_rule" as never,
    {
      p_ticket_id: ticketId,
    } as never,
  );
  if (error) {
    if (error.code === "PGRST202" || /could not find the function/i.test(error.message)) {
      return DEFAULT_PHOTO_RULE;
    }
    throw new Error(error.message);
  }
  return photoRule(data) ?? DEFAULT_PHOTO_RULE;
}

/** The server's refusal of an add, with the reason code already read (null for any other failure). */
export class TicketPhotoError extends Error {
  readonly refusal: PhotoRefusal | null;
  constructor(message: string, refusal: PhotoRefusal | null) {
    super(message);
    this.name = "TicketPhotoError";
    this.refusal = refusal;
  }
}

function errorText(error: { message?: string; details?: string; hint?: string }): string {
  return [error.message, error.details, error.hint].filter(Boolean).join(" | ");
}

/**
 * A task's photos, newest first, each with a signed thumbnail URL. A photo
 * whose thumbnail does not sign falls back to the full image; one that does
 * not sign at all is gone (the nightly purge) and is left out. When the table
 * is not on this database yet the answer is `available: false`, not an error: a shipped
 * build can outlive the server change.
 */
export async function listTicketPhotos(ticketId: string): Promise<TicketPhotoList> {
  const { data, error } = await supabase
    .from("ticket_photos")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: false });

  if (error) {
    if (isPhotosTableMissing(error)) return { available: false, photos: [] };
    throw new Error(error.message);
  }
  const rows = (data ?? []) as unknown as TicketPhotoRow[];
  if (rows.length === 0) return { available: true, photos: [] };

  const bucket = supabase.storage.from(HOUSEHOLD_EVIDENCE_BUCKET);
  const thumbs = await bucket.createSignedUrls(
    rows.map((r) => thumbPath(r.storage_path)),
    SIGNED_URL_SECONDS,
  );
  if (thumbs.error) throw new Error(thumbs.error.message);
  // One answer per path, in order; match by index and never trust a short array.
  const thumbUrls = rows.map((_, i) => thumbs.data?.[i]?.signedUrl ?? null);

  const needFull = rows.map((_, i) => i).filter((i) => !thumbUrls[i]);
  if (needFull.length > 0) {
    const fulls = await bucket.createSignedUrls(
      needFull.map((i) => rows[i].storage_path),
      SIGNED_URL_SECONDS,
    );
    if (fulls.error) throw new Error(fulls.error.message);
    needFull.forEach((rowIndex, k) => {
      thumbUrls[rowIndex] = fulls.data?.[k]?.signedUrl ?? null;
    });
  }

  const photos: TicketPhoto[] = [];
  rows.forEach((row, i) => {
    const thumbUrl = thumbUrls[i];
    if (!thumbUrl) return;
    photos.push({
      id: row.id,
      ticketId: row.ticket_id,
      path: row.storage_path,
      uploadedBy: row.uploaded_by,
      uploaderName: row.uploader_name,
      source: row.source === "completion" ? "completion" : "added",
      createdAt: row.created_at,
      expiresAt: row.expires_at ?? null,
      thumbUrl,
    });
  });
  return { available: true, photos: sortPhotos(photos) };
}

/** Best effort: a photo left behind is removed by the nightly purge anyway. */
async function removeObjects(path: string): Promise<void> {
  try {
    await supabase.storage.from(HOUSEHOLD_EVIDENCE_BUCKET).remove([path, thumbPath(path)]);
  } catch (err) {
    console.warn("[ticket-photos] Couldn't remove the files:", (err as Error).message);
  }
}

/**
 * Adds a photo from the phone: compress and upload it (1200 px, plus the
 * thumbnail) into the TASK's household folder, then record it. A client
 * sends only { ticket_id, storage_path }; the server stamps who and when. If
 * the record is refused the uploaded files are removed again, so a refused
 * photo leaves nothing behind. Throws TicketPhotoError for a refusal.
 */
export async function addTicketPhoto(params: {
  ticketId: string;
  householdId: string;
  localUri: string;
}): Promise<void> {
  const path = photoPath(
    params.householdId,
    params.ticketId,
    photoSuffix(Date.now(), Math.random()),
  );
  await uploadEvidenceImage(params.localUri, path);

  const { error } = await supabase
    .from("ticket_photos")
    .insert({ ticket_id: params.ticketId, storage_path: path });
  if (error) {
    await removeObjects(path);
    const text = errorText(error);
    throw new TicketPhotoError(text, photoRefusal(text));
  }
}

/**
 * Deletes a photo: the row first (the server decides who may), then the files
 * best effort. "gone" means no row was deleted: someone else (or the nightly
 * purge) got there first, or it was not hers to delete.
 */
export async function deleteTicketPhoto(id: string): Promise<"deleted" | "gone"> {
  const { data, error } = await supabase
    .from("ticket_photos")
    .delete()
    .eq("id", id)
    .select("storage_path");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as { storage_path: string }[];
  if (rows.length === 0) return "gone";
  await Promise.all(rows.map((r) => removeObjects(r.storage_path)));
  return "deleted";
}

/** A fresh 15-minute URL of the full photo, for the viewer and for save. Throws when it is gone. */
export async function signTicketPhoto(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(HOUSEHOLD_EVIDENCE_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? "This photo is no longer available.");
  }
  return data.signedUrl;
}
