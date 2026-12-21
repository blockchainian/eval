import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { applySavedState } from '@/lib/api/cache-sync';
import { queryKeys } from '@/lib/api/query-keys';

interface SaveInput {
  itemId: string;
  saved: boolean;
}

export function useSaveItem() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: SaveInput) => toggleSavedItem(itemId, saved),
    onMutate: ({ itemId, saved }) => {
      applySavedState(client, itemId, saved);
    },
    onSuccess: (response) => {
      applySavedState(client, response.itemId, response.isSaved);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: queryKeys.searchAll });
      void client.invalidateQueries({ queryKey: queryKeys.artistAll });
    },
  });
}
