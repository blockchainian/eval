import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/queries';
import type {
  ArtistProfileResponse,
  PlaybackUpdateInput,
  SearchResponse,
} from '@/types/music';

interface ToggleFollowVariables {
  slug: string;
  following?: boolean;
}

interface ToggleSavedItemVariables {
  itemId: string;
  saved?: boolean;
}

export function useToggleFollowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: ToggleFollowVariables) =>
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
        { queryKey: musicQueryKeys.searchRoot() },
        (previous) => {
          if (!previous?.topArtist) {
            return previous;
          }

          if (previous.topArtist.slug !== response.slug) {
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
        queryKey: musicQueryKeys.searchRoot(),
      });
    },
  });
}

export function useToggleSavedItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: ToggleSavedItemVariables) =>
      toggleSavedItem(itemId, saved),
    onSuccess: (response) => {
      queryClient.setQueriesData<SearchResponse>(
        { queryKey: musicQueryKeys.searchRoot() },
        (previous) => {
          if (!previous) {
            return previous;
          }

          const nextUpcomingEvent =
            previous.upcomingEvent &&
            previous.upcomingEvent.id === response.itemId
              ? { ...previous.upcomingEvent, isSaved: response.isSaved }
              : previous.upcomingEvent;

          const nextResults = previous.results.map((result) =>
            result.id === response.itemId
              ? { ...result, isSaved: response.isSaved }
              : result,
          );

          return {
            ...previous,
            upcomingEvent: nextUpcomingEvent,
            results: nextResults,
          };
        },
      );

      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: musicQueryKeys.artistRoot() },
        (previous) => {
          if (!previous) {
            return previous;
          }

          return {
            ...previous,
            popularTracks: previous.popularTracks.map((track) =>
              track.id === response.itemId
                ? { ...track, isSaved: response.isSaved }
                : track,
            ),
            events: previous.events.map((eventItem) =>
              eventItem.id === response.itemId
                ? { ...eventItem, isSaved: response.isSaved }
                : eventItem,
            ),
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchRoot(),
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artistRoot(),
      });
    },
  });
}

export function useUpdatePlaybackMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onSuccess: (playback) => {
      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: musicQueryKeys.artistRoot() },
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
        queryKey: musicQueryKeys.artistRoot(),
      });
    },
  });
}
