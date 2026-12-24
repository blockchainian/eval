import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

interface SaveRequest {
  itemId: string;
  saved: boolean;
}

/** Sets an item's saved state on the server and patches every cached screen. */
export function useSaveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: SaveRequest) =>
      toggleSavedItem(itemId, saved),
    onSuccess: async ({ itemId, isSaved }) => {
      const patch = <Item extends { id: string; isSaved: boolean }>(
        item: Item,
      ): Item => (item.id === itemId ? { ...item, isSaved } : item);

      // Drop in-flight reads that may still carry the previous state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allSearches });
      await queryClient.cancelQueries({ queryKey: queryKeys.allArtists });

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.allSearches },
        (search) =>
          search && {
            ...search,
            upcomingEvent: search.upcomingEvent && patch(search.upcomingEvent),
            results: search.results.map(patch),
          },
      );
      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: queryKeys.allArtists },
        (artist) =>
          artist && {
            ...artist,
            popularTracks: artist.popularTracks.map(patch),
            events: artist.events.map(patch),
          },
      );

      await queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
      await queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
    },
  });
}
