import { useOptimisticMusicMutation } from '@/hooks/use-optimistic-music-mutation';
import { toggleArtistFollow } from '@/lib/api/client';
import { patchArtistFollow } from '@/lib/api/music-cache';

interface FollowChange {
  slug: string;
  isFollowing: boolean;
}

export function useArtistFollow() {
  const { mutate } = useOptimisticMusicMutation<FollowChange>({
    sendRequest: ({ slug, isFollowing }) =>
      toggleArtistFollow(slug, isFollowing),
    patchCache: (queryClient, { slug, isFollowing }) =>
      patchArtistFollow(queryClient, slug, isFollowing),
  });

  function toggleFollow(artist: FollowChange): void {
    mutate({ slug: artist.slug, isFollowing: !artist.isFollowing });
  }

  return toggleFollow;
}
