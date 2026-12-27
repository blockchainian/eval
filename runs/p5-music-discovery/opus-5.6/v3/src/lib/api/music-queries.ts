import * as Haptics from 'expo-haptics';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  fetchArtistProfile,
  fetchDiscover,
  searchCatalog,
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import type {
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
  SearchFilterKey,
  SearchResponse,
} from '@/types/music';

const SEARCH_QUERY_KEY = ['search'];
const ARTIST_QUERY_KEY = ['artist'];

export function useDiscover() {
  return useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
}

export function useCatalogSearch(query: string, filter: SearchFilterKey) {
  return useQuery({
    queryKey: [...SEARCH_QUERY_KEY, query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });
}

export function useArtistProfile(slug: string) {
  return useQuery({
    queryKey: [...ARTIST_QUERY_KEY, slug],
    queryFn: () => fetchArtistProfile(slug),
  });
}

interface FollowArtistInput {
  slug: string;
  isFollowing: boolean;
}

export function useFollowArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    ...buildCatalogMutationOptions(queryClient, setCachedFollow),
    mutationFn: ({ slug, isFollowing }: FollowArtistInput) =>
      toggleArtistFollow(slug, isFollowing),
    onError: (_error, input) => {
      setCachedFollow(queryClient, { ...input, isFollowing: !input.isFollowing });
      notifyMutationFailure();
    },
  });
}

interface SaveItemInput {
  itemId: string;
  isSaved: boolean;
}

export function useSaveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    ...buildCatalogMutationOptions(queryClient, setCachedSaved),
    mutationFn: ({ itemId, isSaved }: SaveItemInput) =>
      toggleSavedItem(itemId, isSaved),
    onError: (_error, input) => {
      setCachedSaved(queryClient, { ...input, isSaved: !input.isSaved });
      notifyMutationFailure();
    },
  });
}

interface UpdatePlaybackInput {
  update: PlaybackUpdateInput;
  previousPlayback: PlaybackState;
}

export function useUpdatePlayback() {
  const queryClient = useQueryClient();

  return useMutation({
    ...buildCatalogMutationOptions(queryClient, applyPlaybackUpdate),
    mutationFn: ({ update }: UpdatePlaybackInput) => updatePlaybackState(update),
    onError: (_error, { previousPlayback }) => {
      setCachedPlayback(queryClient, () => previousPlayback);
      notifyMutationFailure();
    },
  });
}

/**
 * Applies the change to the cache right away, sends mutations one at a time,
 * and refetches the server state after the last queued mutation settles.
 */
function buildCatalogMutationOptions<Input>(
  queryClient: QueryClient,
  applyToCache: (queryClient: QueryClient, input: Input) => void,
) {
  const mutationKey = ['catalog-mutation'];

  return {
    mutationKey,
    scope: { id: 'catalog-mutation' },
    onMutate: async (input: Input) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: SEARCH_QUERY_KEY }),
        queryClient.cancelQueries({ queryKey: ARTIST_QUERY_KEY }),
      ]);
      applyToCache(queryClient, input);
    },
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey }) > 1) {
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: SEARCH_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ARTIST_QUERY_KEY }),
      ]);
    },
  };
}

function setCachedFollow(
  queryClient: QueryClient,
  { slug, isFollowing }: FollowArtistInput,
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

function setCachedSaved(
  queryClient: QueryClient,
  { itemId, isSaved }: SaveItemInput,
): void {
  function markSaved<Item extends { id: string; isSaved: boolean }>(
    item: Item,
  ): Item {
    return item.id === itemId ? { ...item, isSaved } : item;
  }

  updateCachedSearches(queryClient, (search) => ({
    ...search,
    upcomingEvent: search.upcomingEvent && markSaved(search.upcomingEvent),
    results: search.results.map(markSaved),
  }));
  updateCachedArtists(queryClient, (artist) => ({
    ...artist,
    popularTracks: artist.popularTracks.map(markSaved),
    events: artist.events.map(markSaved),
  }));
}

function applyPlaybackUpdate(
  queryClient: QueryClient,
  { update }: UpdatePlaybackInput,
): void {
  setCachedPlayback(queryClient, (playback) => ({
    activeTrackId:
      update.trackId === undefined ? playback.activeTrackId : update.trackId,
    isPlaying: update.isPlaying ?? playback.isPlaying,
    shuffleEnabled: update.shuffleEnabled ?? playback.shuffleEnabled,
  }));
}

function setCachedPlayback(
  queryClient: QueryClient,
  updatePlayback: (playback: PlaybackState) => PlaybackState,
): void {
  updateCachedArtists(queryClient, (artist) => ({
    ...artist,
    playback: updatePlayback(artist.playback),
  }));
}

function updateCachedSearches(
  queryClient: QueryClient,
  updateSearch: (search: SearchResponse) => SearchResponse,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: SEARCH_QUERY_KEY },
    (search) => search && updateSearch(search),
  );
}

function updateCachedArtists(
  queryClient: QueryClient,
  updateArtist: (artist: ArtistProfileResponse) => ArtistProfileResponse,
): void {
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: ARTIST_QUERY_KEY },
    (artist) => artist && updateArtist(artist),
  );
}

function notifyMutationFailure(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
