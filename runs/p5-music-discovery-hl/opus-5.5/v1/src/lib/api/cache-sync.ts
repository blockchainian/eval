import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackState,
  SearchResponse,
} from '@/types/music';

/**
 * Keeps every cached screen payload consistent after a mutation so that
 * Search Results and Artist Profile always show the same follow/saved state.
 */
export function applyFollowState(
  client: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  client.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.searchAll },
    (data) => {
      if (!data?.topArtist || data.topArtist.slug !== slug) {
        return data;
      }

      return { ...data, topArtist: { ...data.topArtist, isFollowing } };
    },
  );

  client.setQueryData<ArtistProfileResponse>(queryKeys.artist(slug), (data) =>
    data ? { ...data, isFollowing } : data,
  );
}

export function applySavedState(
  client: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  client.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.searchAll },
    (data) => {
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
    },
  );

  client.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.artistAll },
    (data) => {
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
    },
  );
}

export function applyPlaybackState(
  client: QueryClient,
  playback: PlaybackState,
): void {
  client.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.artistAll },
    (data) => (data ? { ...data, playback } : data),
  );
}
