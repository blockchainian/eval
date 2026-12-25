import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackUpdateInput,
  SearchResponse,
} from '@/types/music';

export function useToggleFollowArtistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: { slug: string; following?: boolean }) =>
      toggleArtistFollow(slug, following),
    onSuccess: (response) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        musicQueryKeys.artist(response.slug),
        (previous) => {
          if (!previous) {
            return previous;
          }
          return {
            ...previous,
            isFollowing: response.isFollowing,
          };
        },
      );

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: musicQueryKeys.searchAll },
        (previous) => {
          if (!previous || previous.topArtist?.slug !== response.slug) {
            return previous;
          }
          return {
            ...previous,
            topArtist: {
              ...previous.topArtist,
              isFollowing: response.isFollowing,
            },
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artist(response.slug),
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchAll,
      });
    },
  });
}

export function useToggleSavedItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: { itemId: string; saved?: boolean }) =>
      toggleSavedItem(itemId, saved),
    onSuccess: (response) => {
      queryClient.setQueriesData<SearchResponse>(
        { queryKey: musicQueryKeys.searchAll },
        (previous) => {
          if (!previous) {
            return previous;
          }

          const upcomingEvent =
            previous.upcomingEvent && previous.upcomingEvent.id === response.itemId
              ? { ...previous.upcomingEvent, isSaved: response.isSaved }
              : previous.upcomingEvent;

          const results = previous.results.map((item) => {
            if (item.id !== response.itemId) {
              return item;
            }
            return { ...item, isSaved: response.isSaved };
          });

          return {
            ...previous,
            upcomingEvent,
            results,
          };
        },
      );

      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: musicQueryKeys.artistAll },
        (previous) => {
          if (!previous) {
            return previous;
          }

          return {
            ...previous,
            popularTracks: previous.popularTracks.map((track) => {
              if (track.id !== response.itemId) {
                return track;
              }
              return { ...track, isSaved: response.isSaved };
            }),
            events: previous.events.map((event) => {
              if (event.id !== response.itemId) {
                return event;
              }
              return { ...event, isSaved: response.isSaved };
            }),
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchAll,
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artistAll,
      });
    },
  });
}

export function useUpdatePlaybackMutation(artistSlug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onSuccess: (playback) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        musicQueryKeys.artist(artistSlug),
        (previous) => {
          if (!previous) {
            return previous;
          }
          return {
            ...previous,
            playback,
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artist(artistSlug),
      });
    },
  });
}
