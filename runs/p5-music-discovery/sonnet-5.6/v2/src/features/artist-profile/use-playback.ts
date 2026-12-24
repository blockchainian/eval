import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

/** Writes playback state to the server and mirrors the response into cached profiles. */
export function useUpdatePlayback() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (playbackUpdate: PlaybackUpdateInput) => updatePlaybackState(playbackUpdate),
    // One write at a time, so responses cannot arrive out of order.
    scope: { id: 'playback' },
    onSuccess: async (playback) => {
      // Drop in-flight reads that may still carry the previous state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allArtists });

      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: queryKeys.allArtists },
        (artist) => artist && { ...artist, playback },
      );
    },
  });
}
