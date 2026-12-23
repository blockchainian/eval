import { Alert } from 'react-native';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

const FOLLOW_MUTATION_KEY = ['follow-artist'];

function setCachedFollowState(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search?.topArtist?.slug === slug
        ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
        : search,
  );
  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(slug),
    (artist) => artist && { ...artist, isFollowing },
  );
}

/**
 * Follows or unfollows an artist, showing the new state on every screen
 * immediately and reconciling with the server once the last request settles.
 */
export function useFollowArtist(slug: string) {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: FOLLOW_MUTATION_KEY,
    scope: { id: 'follow-artist' },
    mutationFn: (isFollowing: boolean) => toggleArtistFollow(slug, isFollowing),
    onMutate: async (isFollowing) => {
      setCachedFollowState(queryClient, slug, isFollowing);

      // A response already in flight would overwrite the new state.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.artist(slug) }),
      ]);
    },
    onError: (error, isFollowing) => {
      setCachedFollowState(queryClient, slug, !isFollowing);
      Alert.alert('Couldn’t update follow', error.message);
    },
    onSettled: () => {
      const isLastPendingMutation =
        queryClient.isMutating({ mutationKey: FOLLOW_MUTATION_KEY }) === 1;

      if (isLastPendingMutation) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
        void queryClient.invalidateQueries({ queryKey: queryKeys.artist(slug) });
      }
    },
  });

  return mutate;
}
