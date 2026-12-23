import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackState,
  SearchResponse,
} from '@/types/music';

export interface ArtistFollowState {
  slug: string;
  isFollowing: boolean;
}

export interface SavedItemState {
  itemId: string;
  isSaved: boolean;
}

function updateCachedSearches(
  queryClient: QueryClient,
  updateSearch: (search: SearchResponse) => SearchResponse,
) {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) => (search ? updateSearch(search) : undefined),
  );
}

function updateCachedArtists(
  queryClient: QueryClient,
  updateArtist: (artist: ArtistProfileResponse) => ArtistProfileResponse,
) {
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.allArtists },
    (artist) => (artist ? updateArtist(artist) : undefined),
  );
}

/** Applies a follow state to every cached search and artist profile. */
export function writeArtistFollowState(
  queryClient: QueryClient,
  { slug, isFollowing }: ArtistFollowState,
) {
  updateCachedSearches(queryClient, (search) =>
    search.topArtist?.slug === slug
      ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
      : search,
  );

  updateCachedArtists(queryClient, (artist) =>
    artist.slug === slug ? { ...artist, isFollowing } : artist,
  );
}

/** Applies a saved state to every cached result, track, and event with this id. */
export function writeSavedItemState(
  queryClient: QueryClient,
  { itemId, isSaved }: SavedItemState,
) {
  const applySavedState = <T extends { id: string; isSaved: boolean }>(
    entry: T,
  ): T => (entry.id === itemId ? { ...entry, isSaved } : entry);

  updateCachedSearches(queryClient, (search) => ({
    ...search,
    upcomingEvent: search.upcomingEvent && applySavedState(search.upcomingEvent),
    results: search.results.map(applySavedState),
  }));

  updateCachedArtists(queryClient, (artist) => ({
    ...artist,
    popularTracks: artist.popularTracks.map(applySavedState),
    events: artist.events.map(applySavedState),
  }));
}

/** Playback is global, so every cached artist profile receives it. */
export function writePlaybackState(
  queryClient: QueryClient,
  playback: PlaybackState,
) {
  updateCachedArtists(queryClient, (artist) => ({ ...artist, playback }));
}
