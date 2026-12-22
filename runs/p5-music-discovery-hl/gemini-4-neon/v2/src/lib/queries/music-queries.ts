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

export const musicQueryKeys = {
  discover: ['discover'] as const,
  searchRoot: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  artistRoot: ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
};

export function useDiscoverQuery() {
  return useQuery({
    queryKey: musicQueryKeys.discover,
    queryFn: fetchDiscover,
  });
}

export function useCatalogSearchQuery(
  query: string,
  activeFilter: SearchFilterKey,
) {
  const trimmedQuery = query.trim();

  return useQuery({
    queryKey: musicQueryKeys.search(trimmedQuery, activeFilter),
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
  });
}

export function useArtistProfileQuery(slug: string) {
  return useQuery({
    queryKey: musicQueryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
    enabled: slug.trim().length > 0,
  });
}

export function useToggleArtistFollowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: { slug: string; following?: boolean }) =>
      toggleArtistFollow(slug, following),
    onSuccess: (followResult) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        musicQueryKeys.artist(followResult.slug),
        (cachedArtist) => {
          if (!cachedArtist) {
            return cachedArtist;
          }

          return {
            ...cachedArtist,
            isFollowing: followResult.isFollowing,
          };
        },
      );

      queryClient.setQueriesData<SearchResponse>(
        { queryKey: musicQueryKeys.searchRoot },
        (cachedSearch) => {
          if (
            !cachedSearch ||
            !cachedSearch.topArtist ||
            cachedSearch.topArtist.slug !== followResult.slug
          ) {
            return cachedSearch;
          }

          return {
            ...cachedSearch,
            topArtist: {
              ...cachedSearch.topArtist,
              isFollowing: followResult.isFollowing,
            },
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artist(followResult.slug),
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchRoot,
      });
    },
  });
}

export function useToggleSavedItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: { itemId: string; saved?: boolean }) =>
      toggleSavedItem(itemId, saved),
    onSuccess: (savedResult) => {
      queryClient.setQueriesData<SearchResponse>(
        { queryKey: musicQueryKeys.searchRoot },
        (cachedSearch) => {
          if (!cachedSearch) {
            return cachedSearch;
          }

          const updatedUpcomingEvent =
            cachedSearch.upcomingEvent &&
            cachedSearch.upcomingEvent.id === savedResult.itemId
              ? {
                  ...cachedSearch.upcomingEvent,
                  isSaved: savedResult.isSaved,
                }
              : cachedSearch.upcomingEvent;

          const updatedResults = cachedSearch.results.map((catalogRow) => {
            if (catalogRow.id !== savedResult.itemId) {
              return catalogRow;
            }

            return {
              ...catalogRow,
              isSaved: savedResult.isSaved,
            };
          });

          return {
            ...cachedSearch,
            upcomingEvent: updatedUpcomingEvent,
            results: updatedResults,
          };
        },
      );

      queryClient.setQueriesData<ArtistProfileResponse>(
        { queryKey: musicQueryKeys.artistRoot },
        (cachedArtist) => {
          if (!cachedArtist) {
            return cachedArtist;
          }

          const updatedTracks = cachedArtist.popularTracks.map((track) => {
            if (track.id !== savedResult.itemId) {
              return track;
            }

            return {
              ...track,
              isSaved: savedResult.isSaved,
            };
          });

          const updatedEvents = cachedArtist.events.map((artistEvent) => {
            if (artistEvent.id !== savedResult.itemId) {
              return artistEvent;
            }

            return {
              ...artistEvent,
              isSaved: savedResult.isSaved,
            };
          });

          return {
            ...cachedArtist,
            popularTracks: updatedTracks,
            events: updatedEvents,
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artistRoot,
      });
    },
  });
}

export function useUpdatePlaybackMutation(artistSlug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PlaybackUpdateInput) => updatePlaybackState(input),
    onSuccess: (nextPlayback) => {
      queryClient.setQueryData<ArtistProfileResponse>(
        musicQueryKeys.artist(artistSlug),
        (cachedArtist) => {
          if (!cachedArtist) {
            return cachedArtist;
          }

          return {
            ...cachedArtist,
            playback: nextPlayback,
          };
        },
      );

      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artist(artistSlug),
      });
    },
  });
}
