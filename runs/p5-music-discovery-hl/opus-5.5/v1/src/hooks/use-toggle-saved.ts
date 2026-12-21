import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import {
  cancelLibraryQueries,
  invalidateLibraryQueries,
  writeSavedState,
} from '@/lib/api/cache-sync';

export interface ToggleSavedInput {
  itemId: string;
  saved: boolean;
}

/**
 * Saves or removes a library item via POST /api/library/saved/:itemId,
 * optimistically updating every screen that shows the item.
 */
export function useToggleSaved() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: ToggleSavedInput) => toggleSavedItem(itemId, saved),
    onMutate: async ({ itemId, saved }) => {
      await cancelLibraryQueries(queryClient);
      writeSavedState(queryClient, itemId, saved);
    },
    onSuccess: (response) => {
      writeSavedState(queryClient, response.itemId, response.isSaved);
    },
    onSettled: () => invalidateLibraryQueries(queryClient),
  });
}
