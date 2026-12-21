import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { applyFollowState } from '@/lib/api/cache-sync';
import { queryKeys } from '@/lib/api/query-keys';

interface FollowInput {
  slug: string;
  following: boolean;
}

export function useFollowArtist() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: FollowInput) =>
      toggleArtistFollow(slug, following),
    onMutate: async ({ slug, following }) => {
      await client.cancelQueries({ queryKey: queryKeys.artist(slug) });
      applyFollowState(client, slug, following);
    },
    onSuccess: (response) => {
      applyFollowState(client, response.slug, response.isFollowing);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: queryKeys.searchAll });
      void client.invalidateQueries({ queryKey: queryKeys.artistAll });
    },
  });
}
