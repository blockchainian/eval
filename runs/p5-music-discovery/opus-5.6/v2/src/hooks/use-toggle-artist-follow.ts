import * as Haptics from 'expo-haptics';
import { useOptimisticCatalogMutation } from '@/hooks/use-optimistic-catalog-mutation';
import { toggleArtistFollow } from '@/lib/api/client';
import {
  type ArtistFollowState,
  writeArtistFollowState,
} from '@/lib/query/catalog-cache';

export function useToggleArtistFollow() {
  const { mutate } = useOptimisticCatalogMutation<ArtistFollowState>({
    sendState: ({ slug, isFollowing }) => toggleArtistFollow(slug, isFollowing),
    writeStateToCache: writeArtistFollowState,
  });

  return ({ slug, isFollowing }: ArtistFollowState) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    mutate({
      previousState: { slug, isFollowing },
      nextState: { slug, isFollowing: !isFollowing },
    });
  };
}
