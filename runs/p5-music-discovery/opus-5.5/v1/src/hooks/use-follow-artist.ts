import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

interface FollowInput {
  slug: string;
  following: boolean;
}

function applyFollowState(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.searchRoot },
    (data) => {
      if (!data?.topArtist || data.topArtist.slug !== slug) {
        return data;
      }

      return { ...data, topArtist: { ...data.topArtist, isFollowing } };
    },
  );

  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(slug),
    (data) => (data ? { ...data, isFollowing } : data),
  );
}

/** Follows or unfollows an artist and keeps search and profile caches in sync. */
export function useFollowArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: FollowInput) =>
      toggleArtistFollow(slug, following),
    onMutate: ({ slug, following }) => {
      applyFollowState(queryClient, slug, following);
    },
    onSuccess: (response) => {
      applyFollowState(queryClient, response.slug, response.isFollowing);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.searchRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.artistRoot });
    },
  });
}
