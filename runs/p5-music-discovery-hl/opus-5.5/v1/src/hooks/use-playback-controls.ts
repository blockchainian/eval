import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { applyPlaybackState } from '@/lib/api/cache-sync';
import { queryKeys } from '@/lib/api/query-keys';
import type { PlaybackState, PlaybackUpdateInput } from '@/types/music';

function mergePlayback(
  current: PlaybackState,
  input: PlaybackUpdateInput,
): PlaybackState {
  return {
    activeTrackId:
      input.trackId !== undefined ? input.trackId : current.activeTrackId,
    isPlaying: input.isPlaying ?? current.isPlaying,
    shuffleEnabled: input.shuffleEnabled ?? current.shuffleEnabled,
  };
}

/**
 * Drives the shared playback state (play/pause, shuffle, active track)
 * through `POST /api/playback/state`, updating the UI optimistically.
 */
export function usePlaybackControls(
  playback: PlaybackState,
  firstTrackId: string | undefined,
) {
  const client = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onMutate: (input) => {
      applyPlaybackState(client, mergePlayback(playback, input));
    },
    onSuccess: (state) => {
      applyPlaybackState(client, state);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: queryKeys.artistAll });
    },
  });

  function togglePlay() {
    if (playback.activeTrackId) {
      mutation.mutate({ isPlaying: !playback.isPlaying });
      return;
    }

    if (firstTrackId) {
      mutation.mutate({ trackId: firstTrackId, isPlaying: true });
    }
  }

  function toggleShuffle() {
    mutation.mutate({ shuffleEnabled: !playback.shuffleEnabled });
  }

  function selectTrack(trackId: string) {
    if (trackId === playback.activeTrackId) {
      mutation.mutate({ isPlaying: !playback.isPlaying });
      return;
    }

    mutation.mutate({ trackId, isPlaying: true });
  }

  return { togglePlay, toggleShuffle, selectTrack };
}
