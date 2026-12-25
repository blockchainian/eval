import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { playErrorHaptic, playImpactHaptic } from '@/lib/haptics';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

interface FollowChange {
  slug: string;
  isFollowing: boolean;
}

const FOLLOW_MUTATION_KEY = ['follow-artist'];

function writeFollowToCache(
  queryClient: QueryClient,
  { slug, isFollowing }: FollowChange,
) {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search?.topArtist?.slug === slug
        ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
        : search,
  );
  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(slug),
    (artist) => (artist ? { ...artist, isFollowing } : artist),
  );
}

/** Follows or unfollows an artist and keeps every cached screen in sync. */
export function useFollowArtist() {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: FOLLOW_MUTATION_KEY,
    scope: { id: 'follow-artist' },
    mutationFn: ({ slug, isFollowing }: FollowChange) =>
      toggleArtistFollow(slug, isFollowing),
    onMutate: async (change) => {
      playImpactHaptic();
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.artist(change.slug) }),
      ]);
      writeFollowToCache(queryClient, change);
    },
    onError: (_error, change) => {
      playErrorHaptic();
      writeFollowToCache(queryClient, {
        ...change,
        isFollowing: !change.isFollowing,
      });
    },
    onSettled: (_response, _error, { slug }) => {
      // Refetch once, after the last queued change, so no stale state shows.
      if (queryClient.isMutating({ mutationKey: FOLLOW_MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
        void queryClient.invalidateQueries({ queryKey: queryKeys.artist(slug) });
      }
    },
  });

  return mutate;
}
