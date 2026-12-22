import { useOptimisticMusicMutation } from '@/hooks/use-optimistic-music-mutation';
import { toggleSavedItem } from '@/lib/api/client';
import { patchSavedItem } from '@/lib/api/music-cache';

interface SaveableItem {
  id: string;
  isSaved: boolean;
}

export function useSavedLibrary() {
  const { mutate } = useOptimisticMusicMutation<SaveableItem>({
    sendRequest: ({ id, isSaved }) => toggleSavedItem(id, isSaved),
    patchCache: (queryClient, { id, isSaved }) =>
      patchSavedItem(queryClient, id, isSaved),
  });

  function toggleSaved(item: SaveableItem): void {
    mutate({ id: item.id, isSaved: !item.isSaved });
  }

  return toggleSaved;
}
