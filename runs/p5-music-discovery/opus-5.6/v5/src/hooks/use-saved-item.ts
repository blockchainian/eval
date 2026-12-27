import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

/** Saves or removes a library item, keeping every screen that shows it in sync. */
export function useSavedItem(itemId: string) {
  const queryClient = useQueryClient();
  const mutationKey = ['saved-item', itemId];

  const { mutate } = useMutation({
    mutationKey,
    // Rapid taps on one item reach the server in order.
    scope: { id: mutationKey.join(':') },
    mutationFn: (isSaved: boolean) => toggleSavedItem(itemId, isSaved),
    onMutate: async (isSaved) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.allArtists }),
      ]);
      patchCachedSavedState(queryClient, itemId, isSaved);
    },
    onError: (_error, isSaved) => {
      patchCachedSavedState(queryClient, itemId, !isSaved);
      Alert.alert('Unable to update your library', 'Please try again.');
    },
    onSettled: async () => {
      const isLastPendingToggle = queryClient.isMutating({ mutationKey }) === 1;
      if (!isLastPendingToggle) {
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allArtists }),
      ]);
    },
  });

  return { setItemSaved: mutate };
}

function patchCachedSavedState(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  const patchSavedState = <Item extends { id: string; isSaved: boolean }>(
    libraryItem: Item,
  ): Item =>
    libraryItem.id === itemId ? { ...libraryItem, isSaved } : libraryItem;

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search && {
        ...search,
        upcomingEvent:
          search.upcomingEvent && patchSavedState(search.upcomingEvent),
        results: search.results.map(patchSavedState),
      },
  );

  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.allArtists },
    (artist) =>
      artist && {
        ...artist,
        popularTracks: artist.popularTracks.map(patchSavedState),
        events: artist.events.map(patchSavedState),
      },
  );
}
