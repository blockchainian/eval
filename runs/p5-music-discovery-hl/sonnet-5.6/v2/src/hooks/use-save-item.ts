import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function useSaveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: { itemId: string; saved: boolean }) =>
      toggleSavedItem(itemId, saved),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allArtists }),
      ]),
    onError: (error) => Alert.alert('Could not update your library', error.message),
  });
}
