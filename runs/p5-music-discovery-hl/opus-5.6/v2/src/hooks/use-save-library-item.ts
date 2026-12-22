import { Alert } from 'react-native';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

const SAVE_MUTATION_KEY = ['save-library-item'];

interface SaveLibraryItemInput {
  itemId: string;
  isSaved: boolean;
}

function setCachedSavedState(
  queryClient: QueryClient,
  { itemId, isSaved }: SaveLibraryItemInput,
): void {
  const applySavedState = <Item extends { id: string; isSaved: boolean }>(item: Item): Item =>
    item.id === itemId ? { ...item, isSaved } : item;

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search && {
        ...search,
        upcomingEvent: search.upcomingEvent && applySavedState(search.upcomingEvent),
        results: search.results.map(applySavedState),
      },
  );
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.allArtists },
    (artist) =>
      artist && {
        ...artist,
        popularTracks: artist.popularTracks.map(applySavedState),
        events: artist.events.map(applySavedState),
      },
  );
}

/**
 * Saves an item to the library or removes it, showing the new state on every
 * screen immediately and reconciling with the server once the last request settles.
 */
export function useSaveLibraryItem() {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: SAVE_MUTATION_KEY,
    scope: { id: 'save-library-item' },
    mutationFn: ({ itemId, isSaved }: SaveLibraryItemInput) => toggleSavedItem(itemId, isSaved),
    onMutate: async (input) => {
      setCachedSavedState(queryClient, input);

      // A response already in flight would overwrite the new state.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.allArtists }),
      ]);
    },
    onError: (error, { itemId, isSaved }) => {
      setCachedSavedState(queryClient, { itemId, isSaved: !isSaved });
      Alert.alert('Couldn’t update your library', error.message);
    },
    onSettled: () => {
      const isLastPendingMutation =
        queryClient.isMutating({ mutationKey: SAVE_MUTATION_KEY }) === 1;

      if (isLastPendingMutation) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
        void queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
      }
    },
  });

  return mutate;
}
