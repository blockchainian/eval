import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

/**
 * Writes an artist's follow state into every cached search and artist payload,
 * so Screen 2 and Screen 3 stay in sync without waiting for a refetch.
 */
export function writeFollowState(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>({ queryKey: queryKeys.searchAll }, (data) => {
    if (!data?.topArtist || data.topArtist.slug !== slug) {
      return data;
    }

    return { ...data, topArtist: { ...data.topArtist, isFollowing } };
  });

  queryClient.setQueryData<ArtistProfileResponse>(queryKeys.artist(slug), (data) =>
    data ? { ...data, isFollowing } : data,
  );
}

/**
 * Writes a library item's saved state into every cached search and artist payload.
 */
export function writeSavedState(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>({ queryKey: queryKeys.searchAll }, (data) => {
    if (!data) {
      return data;
    }

    return {
      ...data,
      upcomingEvent:
        data.upcomingEvent?.id === itemId
          ? { ...data.upcomingEvent, isSaved }
          : data.upcomingEvent,
      results: data.results.map((item) =>
        item.id === itemId ? { ...item, isSaved } : item,
      ),
    };
  });

  queryClient.setQueriesData<ArtistProfileResponse>({ queryKey: queryKeys.artistAll }, (data) => {
    if (!data) {
      return data;
    }

    return {
      ...data,
      popularTracks: data.popularTracks.map((track) =>
        track.id === itemId ? { ...track, isSaved } : track,
      ),
      events: data.events.map((event) =>
        event.id === itemId ? { ...event, isSaved } : event,
      ),
    };
  });
}

export async function cancelLibraryQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: queryKeys.searchAll }),
    queryClient.cancelQueries({ queryKey: queryKeys.artistAll }),
  ]);
}

export async function invalidateLibraryQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.searchAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.artistAll }),
  ]);
}
