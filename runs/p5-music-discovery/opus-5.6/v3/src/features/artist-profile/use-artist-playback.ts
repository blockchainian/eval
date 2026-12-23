import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
} from '@/types/music';

const PLAYBACK_MUTATION_KEY = ['artist-playback'];

function writePlaybackToCache(
  queryClient: QueryClient,
  artistSlug: string,
  changePlayback: (playback: PlaybackState) => PlaybackState,
): void {
  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(artistSlug),
    (artist) =>
      artist && { ...artist, playback: changePlayback(artist.playback) },
  );
}

function applyPlaybackUpdate(
  playback: PlaybackState,
  { trackId, isPlaying, shuffleEnabled }: PlaybackUpdateInput,
): PlaybackState {
  return {
    activeTrackId: trackId === undefined ? playback.activeTrackId : trackId,
    isPlaying: isPlaying ?? playback.isPlaying,
    shuffleEnabled: shuffleEnabled ?? playback.shuffleEnabled,
  };
}

/** Restores only the fields the failed update changed. */
function revertPlaybackUpdate(
  playback: PlaybackState,
  previousPlayback: PlaybackState,
  { trackId, isPlaying, shuffleEnabled }: PlaybackUpdateInput,
): PlaybackState {
  return {
    activeTrackId:
      trackId === undefined
        ? playback.activeTrackId
        : previousPlayback.activeTrackId,
    isPlaying:
      isPlaying === undefined
        ? playback.isPlaying
        : previousPlayback.isPlaying,
    shuffleEnabled:
      shuffleEnabled === undefined
        ? playback.shuffleEnabled
        : previousPlayback.shuffleEnabled,
  };
}

/** Controls playback from an artist profile, updating the cached artist optimistically. */
export function useArtistPlayback(artist: ArtistProfileResponse) {
  const queryClient = useQueryClient();
  const { slug: artistSlug, playback, popularTracks } = artist;

  const { mutate: updatePlayback } = useMutation({
    mutationKey: PLAYBACK_MUTATION_KEY,
    scope: { id: 'artist-playback' },
    mutationFn: (playbackUpdate: PlaybackUpdateInput) =>
      updatePlaybackState(playbackUpdate),
    onMutate: async (playbackUpdate) => {
      const artistQueryKey = queryKeys.artist(artistSlug);
      await queryClient.cancelQueries({ queryKey: artistQueryKey });

      const previousPlayback =
        queryClient.getQueryData<ArtistProfileResponse>(
          artistQueryKey,
        )?.playback;
      writePlaybackToCache(queryClient, artistSlug, (currentPlayback) =>
        applyPlaybackUpdate(currentPlayback, playbackUpdate),
      );

      return { previousPlayback };
    },
    onError: (_error, playbackUpdate, context) => {
      const previousPlayback = context?.previousPlayback;
      if (previousPlayback) {
        writePlaybackToCache(queryClient, artistSlug, (currentPlayback) =>
          revertPlaybackUpdate(
            currentPlayback,
            previousPlayback,
            playbackUpdate,
          ),
        );
      }
      Alert.alert('Could not update playback', 'Please try again.');
    },
    onSettled: async () => {
      // Later queued changes refetch once they settle.
      if (queryClient.isMutating({ mutationKey: PLAYBACK_MUTATION_KEY }) > 1) {
        return;
      }

      await queryClient.invalidateQueries({
        queryKey: queryKeys.artist(artistSlug),
      });
    },
  });

  function toggleArtistPlayback(): void {
    if (playback.isPlaying) {
      updatePlayback({ isPlaying: false });
      return;
    }

    if (playback.activeTrackId !== null) {
      updatePlayback({ isPlaying: true });
      return;
    }

    const firstPopularTrack = popularTracks[0];
    if (firstPopularTrack) {
      updatePlayback({ trackId: firstPopularTrack.id, isPlaying: true });
    }
  }

  function toggleTrackPlayback(trackId: string): void {
    const isTrackPlaying =
      playback.isPlaying && playback.activeTrackId === trackId;
    updatePlayback({ trackId, isPlaying: !isTrackPlaying });
  }

  function toggleShuffle(): void {
    updatePlayback({ shuffleEnabled: !playback.shuffleEnabled });
  }

  return { toggleArtistPlayback, toggleTrackPlayback, toggleShuffle };
}
