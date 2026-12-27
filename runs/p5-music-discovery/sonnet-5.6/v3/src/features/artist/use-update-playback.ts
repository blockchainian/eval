import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';

/** Writes playback state and refreshes the artist profile that reflects it. */
export function useUpdatePlayback() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['artist'] }),
  });
}
