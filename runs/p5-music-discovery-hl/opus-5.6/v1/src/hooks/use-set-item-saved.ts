import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cancelCatalogQueries,
  refreshCatalogQueries,
  setItemSavedInCache,
} from '@/lib/api/catalog-cache';
import { toggleSavedItem } from '@/lib/api/client';

const SAVE_ITEM_MUTATION_KEY = ['save-item'];

interface SetItemSavedInput {
  itemId: string;
  isSaved: boolean;
}

/** Saves or removes a library item and keeps every cached screen in sync. */
export function useSetItemSaved() {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: SAVE_ITEM_MUTATION_KEY,
    scope: { id: SAVE_ITEM_MUTATION_KEY.join(':') },
    mutationFn: ({ itemId, isSaved }: SetItemSavedInput) =>
      toggleSavedItem(itemId, isSaved),
    onMutate: async ({ itemId, isSaved }) => {
      setItemSavedInCache(queryClient, itemId, isSaved);
      await cancelCatalogQueries(queryClient);
    },
    onError: (_error, { itemId, isSaved }) => {
      setItemSavedInCache(queryClient, itemId, !isSaved);
    },
    onSettled: () => {
      const isLastPendingChange =
        queryClient.isMutating({ mutationKey: SAVE_ITEM_MUTATION_KEY }) === 1;
      if (isLastPendingChange) {
        void refreshCatalogQueries(queryClient);
      }
    },
  });

  return mutate;
}
