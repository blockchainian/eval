import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchArtistProfile,
  fetchDiscover,
  searchCatalog,
  toggleArtistFollow,
  toggleSavedItem,
  updatePlaybackState,
} from '@/lib/api/client';
import type {
  ArtistProfileResponse,
  PlaybackUpdateInput,
  SearchFilterKey,
  SearchResponse,
} from '@/types/music';

export const queryKeys = {
  discover: ['discover'] as const,
  searchAll: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  artistAll: ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
};

export function useDiscoverQuery() {
  return useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });
}

export function useSearchQuery(query: string, filter: SearchFilterKey) {
  const trimmed = query.trim();

  return useQuery({
    queryKey: queryKeys.search(trimmed, filter),
    queryFn: () => searchCatalog(trimmed, filter),
    enabled: trimmed.length > 0,
  });
}

export function useArtistProfileQuery(slug: string) {
  return useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
    enabled: slug.length > 0,
  });
}

export function useToggleFollowMutation(slug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (following?: boolean) => toggleArtistFollow(slug, following),
    onSuccess: (response) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(slug),
        (prev) =>
          prev ? { ...prev, isFollowing: response.isFollowing } : prev,
      );

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.searchAll },
        (prev) => {
          if (!prev?.topArtist || prev.topArtist.slug !== slug) {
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

      void queryClient.invalidateQueries({ queryKey: queryKeys.artist(slug) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.searchAll });
    },
  });
}

export function useToggleSaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: { itemId: string; saved?: boolean }) =>
      toggleSavedItem(itemId, saved),
    onSuccess: (response) => {
      const { itemId, isSaved } = response;

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: queryKeys.searchAll },
        (prev) => {
          if (!prev) {
            return prev;
          }

          return {
            ...prev,
            upcomingEvent:
              prev.upcomingEvent && prev.upcomingEvent.id === itemId
                ? { ...prev.upcomingEvent, isSaved }
                : prev.upcomingEvent,
            results: prev.results.map((item) =>
              item.id === itemId ? { ...item, isSaved } : item,
            ),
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
              track.id === itemId ? { ...track, isSaved } : track,
            ),
            events: prev.events.map((event) =>
              event.id === itemId ? { ...event, isSaved } : event,
            ),
          };
        },
      );

      void queryClient.invalidateQueries({ queryKey: queryKeys.searchAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.artistAll });
    },
  });
}

export function useUpdatePlaybackMutation(slug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onSuccess: (playback) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        queryKeys.artist(slug),
        (prev) => (prev ? { ...prev, playback } : prev),
      );
    },
  });
}
