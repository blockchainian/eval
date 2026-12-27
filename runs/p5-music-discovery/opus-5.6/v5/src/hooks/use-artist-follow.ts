import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

/** Follows or unfollows an artist, keeping every screen that shows it in sync. */
export function useArtistFollow(artistSlug: string) {
  const queryClient = useQueryClient();
  const mutationKey = ['artist-follow', artistSlug];

  const { mutate } = useMutation({
    mutationKey,
    // Rapid taps on one artist reach the server in order.
    scope: { id: mutationKey.join(':') },
    mutationFn: (isFollowing: boolean) =>
      toggleArtistFollow(artistSlug, isFollowing),
    onMutate: async (isFollowing) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.artist(artistSlug) }),
      ]);
      patchCachedFollow(queryClient, artistSlug, isFollowing);
    },
    onError: (_error, isFollowing) => {
      patchCachedFollow(queryClient, artistSlug, !isFollowing);
      Alert.alert('Unable to update follow', 'Please try again.');
    },
    onSettled: async () => {
      const isLastPendingToggle = queryClient.isMutating({ mutationKey }) === 1;
      if (!isLastPendingToggle) {
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.artist(artistSlug),
        }),
      ]);
    },
  });

  return { setArtistFollowing: mutate };
}

function patchCachedFollow(
  queryClient: QueryClient,
  artistSlug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search?.topArtist?.slug === artistSlug
        ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
        : search,
  );

  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(artistSlug),
    (artist) => artist && { ...artist, isFollowing },
  );
}
