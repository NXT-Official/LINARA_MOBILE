import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addTicketPhoto,
  deleteTicketPhoto,
  listTicketPhotos,
  type TicketPhoto,
} from "@/services/api/ticket-photos";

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

  const add = useMutation({
    mutationFn: (localUri: string) =>
      addTicketPhoto({ ticketId: ticketId as string, householdId, localUri }),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (photo: TicketPhoto) => deleteTicketPhoto(photo.id),
    onSettled: refresh,
  });

  return {
    available: query.data?.available ?? true,
    photos: query.data?.photos ?? [],
    loading: query.isLoading,
    loadFailed: query.isError && !query.data,
    reload: () => void query.refetch(),
    add,
    adding: add.isPending,
    remove,
    removing: remove.isPending,
  };
}
