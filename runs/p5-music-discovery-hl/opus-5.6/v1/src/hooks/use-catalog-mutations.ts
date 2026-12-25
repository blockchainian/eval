import { Alert } from 'react-native';
import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow, toggleSavedItem, updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, PlaybackUpdateInput, SearchResponse } from '@/types/music';

interface CatalogMutationOptions<TVariables> {
  sendUpdate: (variables: TVariables) => Promise<unknown>;
  updateCache: (queryClient: QueryClient, variables: TVariables) => void;
}

/**
 * Updates every cached search and artist at once, then confirms with the server.
 * Mutations run one at a time, so the server sees taps in order.
 */
function useCatalogMutation<TVariables>({
  sendUpdate,
  updateCache,
}: CatalogMutationOptions<TVariables>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeys.catalog,
    scope: { id: 'catalog' },
    mutationFn: sendUpdate,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.catalog });
      const previousQueries = queryClient.getQueriesData({ queryKey: queryKeys.catalog });
      updateCache(queryClient, variables);
      return { previousQueries };
    },
    onError: (_error, _variables, context) => {
      for (const [queryKey, cachedResponse] of context?.previousQueries ?? []) {
        queryClient.setQueryData(queryKey, cachedResponse);
      }
      Alert.alert('Something went wrong', 'Your change was not saved. Please try again.');
    },
    onSettled: () => {
      const isLastMutation = queryClient.isMutating({ mutationKey: queryKeys.catalog }) === 1;
      if (isLastMutation) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.catalog });
      }
    },
  });
}

export function useFollowArtist() {
  return useCatalogMutation<{ slug: string; isFollowing: boolean }>({
    sendUpdate: ({ slug, isFollowing }) => toggleArtistFollow(slug, isFollowing),
    updateCache: (queryClient, { slug, isFollowing }) => {
      queryClient.setQueriesData<SearchResponse>({ queryKey: queryKeys.searches }, (search) =>
        search?.topArtist?.slug === slug
          ? { ...search, topArtist: { ...search.topArtist, isFollowing } }
          : search,
      );
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(slug),
        (artist) => artist && { ...artist, isFollowing },
      );
    },
  });
}

export function useSaveItem() {
  return useCatalogMutation<{ itemId: string; isSaved: boolean }>({
    sendUpdate: ({ itemId, isSaved }) => toggleSavedItem(itemId, isSaved),
    updateCache: (queryClient, { itemId, isSaved }) => {
      function markSaved<TItem extends { id: string; isSaved: boolean }>(item: TItem): TItem {
        return item.id === itemId ? { ...item, isSaved } : item;
      }

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.searches },
        (search) =>
          search && {
            ...search,
            upcomingEvent: search.upcomingEvent && markSaved(search.upcomingEvent),
            results: search.results.map(markSaved),
          },
      );
      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: queryKeys.artists },
        (artist) =>
          artist && {
            ...artist,
            popularTracks: artist.popularTracks.map(markSaved),
            events: artist.events.map(markSaved),
          },
      );
    },
  });
}

export function useUpdatePlayback() {
  return useCatalogMutation<PlaybackUpdateInput>({
    sendUpdate: updatePlaybackState,
    updateCache: (queryClient, { trackId, ...playbackChanges }) => {
      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: queryKeys.artists },
        (artist) =>
          artist && {
            ...artist,
            playback: {
              ...artist.playback,
              ...playbackChanges,
              activeTrackId: trackId === undefined ? artist.playback.activeTrackId : trackId,
            },
          },
      );
    },
  });
}
