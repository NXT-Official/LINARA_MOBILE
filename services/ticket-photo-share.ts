import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";

import { tr } from "@/lib/i18n/instance";
import { signTicketPhoto } from "@/services/api/ticket-photos";

/**
 * "Save" for a task photo is the phone's share sheet (Save to Files, Drive,
 * Gallery, WhatsApp...): the photo is signed fresh, downloaded to the cache
 * folder, handed to the sheet, and the temporary copy is deleted once the
 * sheet is closed. Nothing new is asked of the phone: no storage permission.
 */
export async function shareTicketPhoto(path: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(tr("serviceError.shareUnavailable"));
  }
  const url = await signTicketPhoto(path);
  const target = new File(Paths.cache, `linara-photo-${Date.now()}.jpg`);
  let saved: File | null = null;
  try {
    saved = await File.downloadFileAsync(url, target);
    await Sharing.shareAsync(saved.uri, {
      mimeType: "image/jpeg",
      UTI: "public.jpeg",
      dialogTitle: tr("taskPhotos.shareTitle"),
    });
  } finally {
    for (const file of [saved, target]) {
      try {
        if (file?.exists) file.delete();
      } catch (err) {
        console.warn("[ticket-photo-share] Couldn't remove the temp file:", (err as Error).message);
      }
    }
  }
}
