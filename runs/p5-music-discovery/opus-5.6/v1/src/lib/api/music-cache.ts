import type { Query, QueryClient } from '@tanstack/react-query';
import { ARTIST_QUERY_SCOPE, SEARCH_QUERY_SCOPE } from '@/lib/api/queries';
import type {
  ArtistProfileResponse,
  PlaybackState,
  SearchResponse,
} from '@/types/music';

/** Matches every query whose payload embeds follow, saved, or playback state. */
export function isMusicStateQuery(query: Query): boolean {
  const scope = query.queryKey[0];
  return scope === SEARCH_QUERY_SCOPE || scope === ARTIST_QUERY_SCOPE;
}

export function patchArtistFollow(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: [SEARCH_QUERY_SCOPE] },
    (search) => {
      if (search?.topArtist?.slug !== slug) {
        return search;
      }
      return { ...search, topArtist: { ...search.topArtist, isFollowing } };
    },
  );

  queryClient.setQueryData<ArtistProfileResponse>(
    [ARTIST_QUERY_SCOPE, slug],
    (artist) => artist && { ...artist, isFollowing },
  );
}

export function patchSavedItem(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  function patchMatchingItem<Item extends { id: string; isSaved: boolean }>(
    item: Item,
  ): Item {
    return item.id === itemId ? { ...item, isSaved } : item;
  }

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: [SEARCH_QUERY_SCOPE] },
    (search) =>
      search && {
        ...search,
        upcomingEvent:
          search.upcomingEvent && patchMatchingItem(search.upcomingEvent),
        results: search.results.map(patchMatchingItem),
      },
  );

  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: [ARTIST_QUERY_SCOPE] },
    (artist) =>
      artist && {
        ...artist,
        popularTracks: artist.popularTracks.map(patchMatchingItem),
        events: artist.events.map(patchMatchingItem),
      },
  );
}

export function patchPlayback(
  queryClient: QueryClient,
  playbackChanges: Partial<PlaybackState>,
): void {
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: [ARTIST_QUERY_SCOPE] },
    (artist) =>
      artist && {
        ...artist,
        playback: { ...artist.playback, ...playbackChanges },
      },
  );
}
