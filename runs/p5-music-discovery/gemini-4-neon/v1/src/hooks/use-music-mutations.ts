import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import { queryKeys } from '@/lib/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackUpdateInput,
  SearchResponse,
} from '@/types/music';

export function useToggleFollowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: { slug: string; following?: boolean }) =>
      toggleArtistFollow(slug, following),
    onSuccess: (response) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(response.slug),
        (prev) =>
          prev ? { ...prev, isFollowing: response.isFollowing } : prev,
      );

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.searchAll },
        (prev) => {
          if (!prev?.topArtist || prev.topArtist.slug !== response.slug) {
            return prev;
          }

          return {
            ...prev,
            topArtist: {
              ...prev.topArtist,
              isFollowing: response.isFollowing,
            },
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: queryKeys.artist(response.slug),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.searchAll,
      });
    },
  });
}

export function useToggleSaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: { itemId: string; saved?: boolean }) =>
      toggleSavedItem(itemId, saved),
    onSuccess: (response) => {
      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.searchAll },
        (prev) => {
          if (!prev) {
            return prev;
          }

          const updatedEvent =
            prev.upcomingEvent && prev.upcomingEvent.id === response.itemId
              ? { ...prev.upcomingEvent, isSaved: response.isSaved }
              : prev.upcomingEvent;

          const updatedResults = prev.results.map((item) =>
            item.id === response.itemId
              ? { ...item, isSaved: response.isSaved }
              : item,
          );

          return {
            ...prev,
            upcomingEvent: updatedEvent,
            results: updatedResults,
          };
        },
      );

      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: queryKeys.artistAll },
        (prev) => {
          if (!prev) {
            return prev;
          }

          return {
            ...prev,
            popularTracks: prev.popularTracks.map((track) =>
              track.id === response.itemId
                ? { ...track, isSaved: response.isSaved }
                : track,
            ),
            events: prev.events.map((event) =>
              event.id === response.itemId
                ? { ...event, isSaved: response.isSaved }
                : event,
            ),
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: queryKeys.searchAll,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.artistAll,
      });
    },
  });
}

export function usePlaybackMutation(artistSlug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onSuccess: (playback) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(artistSlug),
        (prev) => (prev ? { ...prev, playback } : prev),
      );
      queryClient.setQueryData(queryKeys.playback, playback);
    },
  });
}
