import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

export interface ArtistFollowInput {
  artistSlug: string;
  isFollowing: boolean;
}

/** Sets the follow state and writes it into every cached search and artist payload. */
export function useArtistFollow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ artistSlug, isFollowing }: ArtistFollowInput) =>
      toggleArtistFollow(artistSlug, isFollowing),
    onSuccess: async ({ slug, isFollowing }) => {
      // An in-flight read could otherwise overwrite the new state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allSearches });
      await queryClient.cancelQueries({ queryKey: queryKeys.allArtists });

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
      await queryClient.invalidateQueries({ queryKey: queryKeys.allSearches });
      await queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
    },
  });
}
