import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import {
  cancelLibraryQueries,
  invalidateLibraryQueries,
  writeFollowState,
} from '@/lib/api/cache-sync';

export interface FollowArtistInput {
  slug: string;
  following: boolean;
}

/**
 * Follows or unfollows an artist via POST /api/artists/:slug/follow,
 * optimistically updating every screen that shows the artist.
 */
export function useFollowArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: FollowArtistInput) =>
      toggleArtistFollow(slug, following),
    onMutate: async ({ slug, following }) => {
      await cancelLibraryQueries(queryClient);
      writeFollowState(queryClient, slug, following);
    },
    onSuccess: (response) => {
      writeFollowState(queryClient, response.slug, response.isFollowing);
    },
    onSettled: () => invalidateLibraryQueries(queryClient),
  });
}
