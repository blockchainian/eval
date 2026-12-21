import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistPopularTrack,
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
} from '@/types/music';

function mergePlayback(current: PlaybackState, input: PlaybackUpdateInput): PlaybackState {
  return {
    activeTrackId: input.trackId !== undefined ? input.trackId : current.activeTrackId,
    isPlaying: input.isPlaying ?? current.isPlaying,
    shuffleEnabled: input.shuffleEnabled ?? current.shuffleEnabled,
  };
}

/**
 * Play/pause, shuffle and track selection via POST /api/playback/state,
 * reflected optimistically in the artist profile cache.
 */
export function usePlayback(slug: string, playback: PlaybackState, tracks: ArtistPopularTrack[]) {
  const queryClient = useQueryClient();
  const artistKey = queryKeys.artist(slug);

  const mutation = useMutation({
    mutationFn: updatePlaybackState,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: artistKey });
      queryClient.setQueryData<ArtistProfileResponse>(artistKey, (data) =>
        data ? { ...data, playback: mergePlayback(data.playback, input) } : data,
      );
    },
    onSuccess: (serverPlayback) => {
      queryClient.setQueryData<ArtistProfileResponse>(artistKey, (data) =>
        data ? { ...data, playback: serverPlayback } : data,
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: artistKey }),
  });

  function togglePlay() {
    if (playback.isPlaying) {
      mutation.mutate({ isPlaying: false });
      return;
    }

    if (playback.activeTrackId === null && tracks[0]) {
      mutation.mutate({ trackId: tracks[0].id, isPlaying: true });
      return;
    }

    mutation.mutate({ isPlaying: true });
  }

  function toggleShuffle() {
    mutation.mutate({ shuffleEnabled: !playback.shuffleEnabled });
  }

  function selectTrack(trackId: string) {
    if (playback.activeTrackId === trackId) {
      mutation.mutate({ isPlaying: !playback.isPlaying });
      return;
    }

    mutation.mutate({ trackId, isPlaying: true });
  }

  return { togglePlay, toggleShuffle, selectTrack };
}
