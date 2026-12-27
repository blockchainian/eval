import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse } from '@/types/music';

/** Posts a playback change and writes the result into cached artist payloads. */
export function usePlaybackUpdate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: async (playback) => {
      // An in-flight read could otherwise overwrite the new state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allArtists });
      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: queryKeys.allArtists },
        (artist) => artist && { ...artist, playback },
      );
    },
  });
}
