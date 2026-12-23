import * as Haptics from 'expo-haptics';
import { useOptimisticCatalogMutation } from '@/hooks/use-optimistic-catalog-mutation';
import { toggleSavedItem } from '@/lib/api/client';
import {
  type SavedItemState,
  writeSavedItemState,
} from '@/lib/query/catalog-cache';

export function useToggleSavedItem() {
  const { mutate } = useOptimisticCatalogMutation<SavedItemState>({
    sendState: ({ itemId, isSaved }) => toggleSavedItem(itemId, isSaved),
    writeStateToCache: writeSavedItemState,
  });

  return ({ itemId, isSaved }: SavedItemState) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    mutate({
      previousState: { itemId, isSaved },
      nextState: { itemId, isSaved: !isSaved },
    });
  };
}
