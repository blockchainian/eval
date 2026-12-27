import { Alert } from 'react-native';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  cancelCatalogQueries,
  invalidateCatalogQueries,
  setCachedFollowing,
  setCachedPlayback,
  setCachedSaved,
} from '@/lib/api/catalog-queries';
import {
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import type { PlaybackUpdateInput } from '@/types/music';

const CATALOG_MUTATION_KEY = ['catalog-mutation'];

export interface FollowInput {
  slug: string;
  isFollowing: boolean;
}

export interface SaveInput {
  itemId: string;
  isSaved: boolean;
}

export function useFollowMutation() {
  return useCatalogMutation<FollowInput>({
    sendUpdate: ({ slug, isFollowing }) => toggleArtistFollow(slug, isFollowing),
    applyToCache: (queryClient, { slug, isFollowing }) =>
      setCachedFollowing(queryClient, slug, isFollowing),
  });
}

export function useSaveMutation() {
  return useCatalogMutation<SaveInput>({
    sendUpdate: ({ itemId, isSaved }) => toggleSavedItem(itemId, isSaved),
    applyToCache: (queryClient, { itemId, isSaved }) =>
      setCachedSaved(queryClient, itemId, isSaved),
  });
}

export function usePlaybackMutation() {
  return useCatalogMutation<PlaybackUpdateInput>({
    sendUpdate: updatePlaybackState,
    applyToCache: setCachedPlayback,
  });
}

interface CatalogMutationConfig<Input> {
  sendUpdate: (input: Input) => Promise<unknown>;
  applyToCache: (queryClient: QueryClient, input: Input) => void;
}

/**
 * Shows the change on every cached screen at once, then refetches from the server.
 * The shared scope sends rapid toggles in order, and only the last one refetches,
 * so an older response never overwrites a newer change.
 */
function useCatalogMutation<Input>({
  sendUpdate,
  applyToCache,
}: CatalogMutationConfig<Input>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: CATALOG_MUTATION_KEY,
    scope: { id: 'catalog' },
    mutationFn: sendUpdate,
    onMutate: async (input: Input) => {
      applyToCache(queryClient, input);
      await cancelCatalogQueries(queryClient);
    },
    onError: (error) => {
      Alert.alert('Something went wrong', error.message);
    },
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey: CATALOG_MUTATION_KEY }) === 1) {
        await invalidateCatalogQueries(queryClient);
      }
    },
  });
}
