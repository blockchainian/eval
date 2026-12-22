import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cancelCatalogQueries,
  refreshCatalogQueries,
  setArtistFollowingInCache,
} from '@/lib/api/catalog-cache';
import { toggleArtistFollow } from '@/lib/api/client';

/** Follows or unfollows an artist and keeps every cached screen in sync. */
export function useSetArtistFollowing(artistSlug: string) {
  const queryClient = useQueryClient();
  const mutationKey = ['follow-artist', artistSlug];

  const { mutate } = useMutation({
    mutationKey,
    scope: { id: mutationKey.join(':') },
    mutationFn: (isFollowing: boolean) =>
      toggleArtistFollow(artistSlug, isFollowing),
    onMutate: async (isFollowing) => {
      setArtistFollowingInCache(queryClient, artistSlug, isFollowing);
      await cancelCatalogQueries(queryClient);
    },
    onError: (_error, isFollowing) => {
      setArtistFollowingInCache(queryClient, artistSlug, !isFollowing);
    },
    onSettled: () => {
      const isLastPendingChange = queryClient.isMutating({ mutationKey }) === 1;
      if (isLastPendingChange) {
        void refreshCatalogQueries(queryClient);
      }
    },
  });

  return mutate;
}
