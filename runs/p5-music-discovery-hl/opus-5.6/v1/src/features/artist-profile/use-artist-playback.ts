import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
} from '@/types/music';

const PLAYBACK_MUTATION_KEY = ['update-playback'];

function applyPlaybackUpdate(
  playback: PlaybackState,
  update: PlaybackUpdateInput,
): PlaybackState {
  return {
    activeTrackId:
      update.trackId === undefined ? playback.activeTrackId : update.trackId,
    isPlaying: update.isPlaying ?? playback.isPlaying,
    shuffleEnabled: update.shuffleEnabled ?? playback.shuffleEnabled,
  };
}

/** Playback commands for the artist profile, applied optimistically. */
export function useArtistPlayback(artist: ArtistProfileResponse) {
  const queryClient = useQueryClient();
  const artistQueryKey = queryKeys.artist(artist.slug);
  const { playback, popularTracks } = artist;

  const { mutate: updatePlayback } = useMutation({
    mutationKey: PLAYBACK_MUTATION_KEY,
    scope: { id: PLAYBACK_MUTATION_KEY.join(':') },
    mutationFn: updatePlaybackState,
    onMutate: async (update: PlaybackUpdateInput) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        artistQueryKey,
        (cachedArtist) =>
          cachedArtist
            ? {
                ...cachedArtist,
                playback: applyPlaybackUpdate(cachedArtist.playback, update),
              }
            : cachedArtist,
      );
      await queryClient.cancelQueries({ queryKey: artistQueryKey });

      return { previousPlayback: playback };
    },
    onError: (_error, _update, context) => {
      if (!context) {
        return;
      }

      queryClient.setQueryData<ArtistProfileResponse>(
        artistQueryKey,
        (cachedArtist) =>
          cachedArtist
            ? { ...cachedArtist, playback: context.previousPlayback }
            : cachedArtist,
      );
    },
    onSettled: () => {
      const isLastPendingChange =
        queryClient.isMutating({ mutationKey: PLAYBACK_MUTATION_KEY }) === 1;
      if (isLastPendingChange) {
        void queryClient.invalidateQueries({ queryKey: artistQueryKey });
      }
    },
  });

  function togglePlaying() {
    updatePlayback({
      trackId: playback.activeTrackId ?? popularTracks[0]?.id ?? null,
      isPlaying: !playback.isPlaying,
    });
  }

  function toggleShuffle() {
    updatePlayback({ shuffleEnabled: !playback.shuffleEnabled });
  }

  function toggleTrack(trackId: string) {
    const isActiveTrack = trackId === playback.activeTrackId;
    updatePlayback({
      trackId,
      isPlaying: isActiveTrack ? !playback.isPlaying : true,
    });
  }

  return { togglePlaying, toggleShuffle, toggleTrack };
}
