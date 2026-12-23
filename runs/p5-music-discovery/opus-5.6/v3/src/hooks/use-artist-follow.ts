import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

const FOLLOW_MUTATION_KEY = ['artist-follow'];

interface ArtistFollowChange {
  slug: string;
  following: boolean;
}

function writeArtistFollowToCache(
  queryClient: QueryClient,
  { slug, following }: ArtistFollowChange,
): void {
  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(slug),
    (artist) => artist && { ...artist, isFollowing: following },
  );

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) => {
      if (search?.topArtist?.slug !== slug) {
        return search;
      }

      return {
        ...search,
        topArtist: { ...search.topArtist, isFollowing: following },
      };
    },
  );
}

/** Follows or unfollows an artist, updating every cached screen optimistically. */
export function useArtistFollow() {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: FOLLOW_MUTATION_KEY,
    scope: { id: 'artist-follow' },
    mutationFn: ({ slug, following }: ArtistFollowChange) =>
      toggleArtistFollow(slug, following),
    onMutate: async (change) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.artist(change.slug) }),
      ]);
      writeArtistFollowToCache(queryClient, change);
    },
    onError: (_error, change) => {
      writeArtistFollowToCache(queryClient, {
        ...change,
        following: !change.following,
      });
      Alert.alert('Could not update follow', 'Please try again.');
    },
    onSettled: async (_response, _error, { slug }) => {
      // Later queued changes refetch once they settle.
      if (queryClient.isMutating({ mutationKey: FOLLOW_MUTATION_KEY }) > 1) {
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
        queryClient.invalidateQueries({ queryKey: queryKeys.artist(slug) }),
      ]);
    },
  });

  return { setArtistFollowing: mutate };
}
