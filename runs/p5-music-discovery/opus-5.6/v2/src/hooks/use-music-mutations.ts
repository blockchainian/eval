import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { Alert } from 'react-native';
import {
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
  SearchResponse,
} from '@/types/music';

const MUSIC_MUTATION_KEY = ['music'];

export interface ArtistFollowChange {
  slug: string;
  isFollowing: boolean;
}

export interface SavedItemChange {
  itemId: string;
  isSaved: boolean;
}

export function useArtistFollowMutation() {
  return useOptimisticMusicMutation<ArtistFollowChange>({
    sendChange: ({ slug, isFollowing }) => toggleArtistFollow(slug, isFollowing),
    applyChange: (queryClient, { slug, isFollowing }) => {
      writeArtistFollow(queryClient, { slug, isFollowing });

      return () =>
        writeArtistFollow(queryClient, { slug, isFollowing: !isFollowing });
    },
  });
}

export function useSavedItemMutation() {
  return useOptimisticMusicMutation<SavedItemChange>({
    sendChange: ({ itemId, isSaved }) => toggleSavedItem(itemId, isSaved),
    applyChange: (queryClient, { itemId, isSaved }) => {
      writeSavedItem(queryClient, { itemId, isSaved });

      return () => writeSavedItem(queryClient, { itemId, isSaved: !isSaved });
    },
  });
}

export function usePlaybackMutation(artistSlug: string) {
  return useOptimisticMusicMutation<PlaybackUpdateInput>({
    sendChange: updatePlaybackState,
    applyChange: (queryClient, playbackUpdate) => {
      const previousPlayback = queryClient.getQueryData<ArtistProfileResponse>(
        queryKeys.artist(artistSlug),
      )?.playback;

      if (!previousPlayback) {
        return () => undefined;
      }

      const { trackId = previousPlayback.activeTrackId, ...playbackFlags } =
        playbackUpdate;
      writePlayback(queryClient, {
        ...previousPlayback,
        ...playbackFlags,
        activeTrackId: trackId,
      });

      return () => writePlayback(queryClient, previousPlayback);
    },
  });
}

interface OptimisticMusicMutationOptions<TChange> {
  sendChange: (change: TChange) => Promise<unknown>;
  /** Writes the change into every cached screen and returns its rollback. */
  applyChange: (queryClient: QueryClient, change: TChange) => () => void;
}

/**
 * Shows a change on every screen immediately, sends changes one at a time in tap
 * order, and refetches server state once the last pending change settles.
 */
function useOptimisticMusicMutation<TChange>({
  sendChange,
  applyChange,
}: OptimisticMusicMutationOptions<TChange>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: MUSIC_MUTATION_KEY,
    scope: { id: 'music' },
    mutationFn: sendChange,
    onMutate: (change) => {
      // Cancelling synchronously keeps an in-flight read from undoing the change.
      void queryClient.cancelQueries({ queryKey: queryKeys.allSearches });
      void queryClient.cancelQueries({ queryKey: queryKeys.allArtists });

      return { rollBackChange: applyChange(queryClient, change) };
    },
    onError: (_error, _change, mutationContext) => {
      mutationContext?.rollBackChange();
      Alert.alert("Couldn't save your change", 'Please try again.');
    },
    onSettled: () => {
      const isLastPendingChange =
        queryClient.isMutating({ mutationKey: MUSIC_MUTATION_KEY }) === 1;

      if (isLastPendingChange) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
        void queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
      }
    },
  });
}

function writeArtistFollow(
  queryClient: QueryClient,
  { slug, isFollowing }: ArtistFollowChange,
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

function writeSavedItem(
  queryClient: QueryClient,
  { itemId, isSaved }: SavedItemChange,
): void {
  const updateSavedFlag = <TItem extends { id: string; isSaved: boolean }>(
    item: TItem,
  ): TItem => (item.id === itemId ? { ...item, isSaved } : item);

  updateCachedSearches(queryClient, (search) => ({
    ...search,
    upcomingEvent: search.upcomingEvent && updateSavedFlag(search.upcomingEvent),
    results: search.results.map(updateSavedFlag),
  }));
  updateCachedArtists(queryClient, (artist) => ({
    ...artist,
    popularTracks: artist.popularTracks.map(updateSavedFlag),
    events: artist.events.map(updateSavedFlag),
  }));
}

function writePlayback(queryClient: QueryClient, playback: PlaybackState): void {
  updateCachedArtists(queryClient, (artist) => ({ ...artist, playback }));
}

function updateCachedSearches(
  queryClient: QueryClient,
  updateSearch: (search: SearchResponse) => SearchResponse,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) => search && updateSearch(search),
  );
}

function updateCachedArtists(
  queryClient: QueryClient,
  updateArtist: (artist: ArtistProfileResponse) => ArtistProfileResponse,
): void {
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.allArtists },
    (artist) => artist && updateArtist(artist),
  );
}
