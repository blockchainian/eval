import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

export interface SavedItemInput {
  itemId: string;
  isSaved: boolean;
}

/** Sets the saved state and writes it into every cached search and artist payload. */
export function useSavedItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, isSaved }: SavedItemInput) =>
      toggleSavedItem(itemId, isSaved),
    onSuccess: async ({ itemId, isSaved }) => {
      // An in-flight read could otherwise overwrite the new state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allSearches });
      await queryClient.cancelQueries({ queryKey: queryKeys.allArtists });

      const applySavedState = <Item extends { id: string; isSaved: boolean }>(
        item: Item,
      ): Item => (item.id === itemId ? { ...item, isSaved } : item);

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.allSearches },
        (search) =>
          search && {
            ...search,
            upcomingEvent:
              search.upcomingEvent && applySavedState(search.upcomingEvent),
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
      await queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
      await queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
    },
  });
}
