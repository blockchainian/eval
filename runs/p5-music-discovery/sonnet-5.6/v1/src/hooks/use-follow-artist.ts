import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

interface FollowRequest {
  slug: string;
  following: boolean;
}

/** Sets the follow state on the server and patches every cached screen. */
export function useFollowArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: FollowRequest) =>
      toggleArtistFollow(slug, following),
    onSuccess: async ({ slug, isFollowing }) => {
      // Drop in-flight reads that may still carry the previous state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allSearches });
      await queryClient.cancelQueries({ queryKey: queryKeys.artist(slug) });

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

      await queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
      await queryClient.invalidateQueries({ queryKey: queryKeys.artist(slug) });
    },
  });
}
