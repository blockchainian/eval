import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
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

function applyPlayback(
  queryClient: QueryClient,
  update: (current: PlaybackState) => PlaybackState,
): void {
  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.artistRoot },
    (data) => (data ? { ...data, playback: update(data.playback) } : data),
  );
}

/** Sends playback changes to the API, reflecting them optimistically. */
export function usePlaybackControl() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onMutate: (input) => {
      applyPlayback(queryClient, (current) => mergePlayback(current, input));
    },
    onSuccess: (playback) => {
      applyPlayback(queryClient, () => playback);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.artistRoot });
    },
  });
}
