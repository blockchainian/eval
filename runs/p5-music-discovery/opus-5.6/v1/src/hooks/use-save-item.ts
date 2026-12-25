import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { playErrorHaptic, playImpactHaptic } from '@/lib/haptics';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

interface SaveChange {
  itemId: string;
  isSaved: boolean;
}

const SAVE_MUTATION_KEY = ['save-item'];

function writeSaveToCache(
  queryClient: QueryClient,
  { itemId, isSaved }: SaveChange,
) {
  const applyChange = <Saveable extends { id: string; isSaved: boolean }>(
    saveable: Saveable,
  ): Saveable => (saveable.id === itemId ? { ...saveable, isSaved } : saveable);

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search && {
        ...search,
        upcomingEvent: search.upcomingEvent && applyChange(search.upcomingEvent),
        results: search.results.map(applyChange),
      },
  );
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.allArtists },
    (artist) =>
      artist && {
        ...artist,
        popularTracks: artist.popularTracks.map(applyChange),
        events: artist.events.map(applyChange),
      },
  );
}

/** Saves or removes a library item and keeps every cached screen in sync. */
export function useSaveItem() {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: SAVE_MUTATION_KEY,
    scope: { id: 'save-item' },
    mutationFn: ({ itemId, isSaved }: SaveChange) =>
      toggleSavedItem(itemId, isSaved),
    onMutate: async (change) => {
      playImpactHaptic();
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.allArtists }),
      ]);
      writeSaveToCache(queryClient, change);
    },
    onError: (_error, change) => {
      playErrorHaptic();
      writeSaveToCache(queryClient, { ...change, isSaved: !change.isSaved });
    },
    onSettled: () => {
      // Refetch once, after the last queued change, so no stale state shows.
      if (queryClient.isMutating({ mutationKey: SAVE_MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
        void queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
      }
    },
  });

  return mutate;
}
