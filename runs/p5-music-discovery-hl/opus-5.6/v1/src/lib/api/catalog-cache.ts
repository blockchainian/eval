import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

/** Stops in-flight reads from overwriting an optimistic catalog change. */
export async function cancelCatalogQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: queryKeys.searches }),
    queryClient.cancelQueries({ queryKey: queryKeys.artists }),
  ]);
}

export async function refreshCatalogQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.searches }),
    queryClient.invalidateQueries({ queryKey: queryKeys.artists }),
  ]);
}

export function setArtistFollowingInCache(
  queryClient: QueryClient,
  artistSlug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.searches },
    (search) => {
      if (!search?.topArtist || search.topArtist.slug !== artistSlug) {
        return search;
      }

      return { ...search, topArtist: { ...search.topArtist, isFollowing } };
    },
  );

  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(artistSlug),
    (artist) => (artist ? { ...artist, isFollowing } : artist),
  );
}

export function setItemSavedInCache(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  function updateMatchingItem<Item extends { id: string; isSaved: boolean }>(
    item: Item,
  ): Item {
    return item.id === itemId ? { ...item, isSaved } : item;
  }

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.searches },
    (search) => {
      if (!search) {
        return search;
      }

      return {
        ...search,
        upcomingEvent: search.upcomingEvent
          ? updateMatchingItem(search.upcomingEvent)
          : null,
        results: search.results.map(updateMatchingItem),
      };
    },
  );

  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.artists },
    (artist) => {
      if (!artist) {
        return artist;
      }

      return {
        ...artist,
        popularTracks: artist.popularTracks.map(updateMatchingItem),
        events: artist.events.map(updateMatchingItem),
      };
    },
  );
}
