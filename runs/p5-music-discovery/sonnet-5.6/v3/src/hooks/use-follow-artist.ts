import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';

/** Sets follow state and refreshes every screen that shows it. */
export function useFollowArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: { slug: string; following: boolean }) =>
      toggleArtistFollow(slug, following),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['search'] }),
        queryClient.invalidateQueries({ queryKey: ['artist'] }),
      ]),
  });
}
