import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query';
import { fetchArtistProfile, fetchDiscover, searchCatalog } from '@/lib/api/client';
import type {
  ArtistProfileResponse,
  PlaybackUpdateInput,
  SearchFilterKey,
  SearchResponse,
} from '@/types/music';

const SEARCH_KEY = ['search'] as const;
const ARTIST_KEY = ['artist'] as const;

export function discoverQueryOptions() {
  return queryOptions({ queryKey: ['discover'], queryFn: fetchDiscover });
}

/** Keeps the previous results on screen while the next query or filter loads. */
export function searchQueryOptions(query: string, filter: SearchFilterKey) {
  return queryOptions({
    queryKey: [...SEARCH_KEY, query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });
}

export function artistQueryOptions(slug: string) {
  return queryOptions({
    queryKey: [...ARTIST_KEY, slug],
    queryFn: () => fetchArtistProfile(slug),
  });
}

export async function cancelCatalogQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: SEARCH_KEY }),
    queryClient.cancelQueries({ queryKey: ARTIST_KEY }),
  ]);
}

export async function invalidateCatalogQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: SEARCH_KEY }),
    queryClient.invalidateQueries({ queryKey: ARTIST_KEY }),
  ]);
}

export function setCachedFollowing(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  updateCachedSearches(queryClient, (search) =>
    search.topArtist?.slug === slug
      ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
      : search,
  );
  updateCachedArtists(queryClient, (artist) =>
    artist.slug === slug ? { ...artist, isFollowing } : artist,
  );
}

export function setCachedSaved(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  const applySaved = <Item extends { id: string; isSaved: boolean }>(item: Item): Item =>
    item.id === itemId ? { ...item, isSaved } : item;

  updateCachedSearches(queryClient, (search) => ({
    ...search,
    upcomingEvent: search.upcomingEvent && applySaved(search.upcomingEvent),
    results: search.results.map(applySaved),
  }));
  updateCachedArtists(queryClient, (artist) => ({
    ...artist,
    popularTracks: artist.popularTracks.map(applySaved),
    events: artist.events.map(applySaved),
  }));
}

export function setCachedPlayback(
  queryClient: QueryClient,
  { trackId, isPlaying, shuffleEnabled }: PlaybackUpdateInput,
): void {
  updateCachedArtists(queryClient, (artist) => ({
    ...artist,
    playback: {
      activeTrackId: trackId === undefined ? artist.playback.activeTrackId : trackId,
      isPlaying: isPlaying ?? artist.playback.isPlaying,
      shuffleEnabled: shuffleEnabled ?? artist.playback.shuffleEnabled,
    },
  }));
}

function updateCachedSearches(
  queryClient: QueryClient,
  updateSearch: (search: SearchResponse) => SearchResponse,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: SEARCH_KEY },
    (search) => search && updateSearch(search),
  );
}

function updateCachedArtists(
  queryClient: QueryClient,
  updateArtist: (artist: ArtistProfileResponse) => ArtistProfileResponse,
): void {
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: ARTIST_KEY },
    (artist) => artist && updateArtist(artist),
  );
}
