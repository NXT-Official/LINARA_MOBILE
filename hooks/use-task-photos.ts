import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addTicketPhoto,
  deleteTicketPhoto,
  getTicketPhotoRule,
  listTicketPhotos,
  type TicketPhoto,
} from "@/services/api/ticket-photos";
import { DEFAULT_PHOTO_RULE, type PhotoRule } from "@/lib/task-photos";

/** How often the open sheet looks for photos the manager added or the purge removed. */
export const TASK_PHOTOS_REFRESH_MS = 30_000;

/**
 * A task's photos while its sheet is open: loaded on open, refreshed every
 * 30 seconds, and again after she adds or deletes one. There is no made-up
 * row while an upload runs: `adding` is true instead, and the screen draws a
 * placeholder tile. `available` is false when the server has no photos table
 * yet (a build can outlive the server change): the screen then shows nothing.
 */
export function useTaskPhotos(ticketId: string | null, householdId: string, open = true) {
  const queryClient = useQueryClient();
  const key = ["task-photos", ticketId];
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const query = useQuery({
    queryKey: key,
    queryFn: () => listTicketPhotos(ticketId as string),
    enabled: Boolean(ticketId) && open,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: open ? TASK_PHOTOS_REFRESH_MS : false,
  });

  const rule = useTaskPhotoRule(ticketId, open);

  const add = useMutation({
    mutationFn: (localUri: string) =>
      addTicketPhoto({ ticketId: ticketId as string, householdId, localUri }),
    onSettled: () => {
      void refresh();
      void queryClient.invalidateQueries({ queryKey: ["task-photo-rule", ticketId] });
    },
  });
  const remove = useMutation({
    mutationFn: (photo: TicketPhoto) => deleteTicketPhoto(photo.id),
    onSettled: refresh,
  });

  return {
    available: query.data?.available ?? true,
    photos: query.data?.photos ?? [],
    loading: query.isLoading,
    rule,
    loadFailed: query.isError && !query.data,
    reload: () => void query.refetch(),
    add,
    adding: add.isPending,
    remove,
    removing: remove.isPending,
  };
}

/**
 * What the household's plan lets this task carry: null until the first answer.
 * With no answer at all (offline on first open) it is the usual 5, and the
 * server still decides.
 */
export function useTaskPhotoRule(ticketId: string | null, open = true): PhotoRule | null {
  const query = useQuery({
    queryKey: ["task-photo-rule", ticketId],
    queryFn: () => getTicketPhotoRule(ticketId as string),
    enabled: Boolean(ticketId) && open,
    staleTime: 60_000,
    refetchInterval: open ? TASK_PHOTOS_REFRESH_MS : false,
  });
  if (query.data) return query.data;
  return query.isError || query.fetchStatus === "paused" ? DEFAULT_PHOTO_RULE : null;
}
