import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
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
  searchAll: ['search'] as const,
  search: (query: string, filter: SearchFilterKey) =>
    ['search', query, filter] as const,
  artistAll: ['artist'] as const,
  artist: (slug: string) => ['artist', slug] as const,
};

function syncArtistFollowInCache(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueryData<ArtistProfileResponse>(
    musicQueryKeys.artist(slug),
    (previous) => (previous ? { ...previous, isFollowing } : previous),
  );

  queryClient.setQueriesData<SearchResponse>(
    { queryKey: musicQueryKeys.searchAll },
    (previous) => {
      if (!previous?.topArtist || previous.topArtist.slug !== slug) {
        return previous;
      }

      return {
        ...previous,
        topArtist: {
          ...previous.topArtist,
          isFollowing,
        },
      };
    },
  );
}

function syncSavedItemInCache(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: musicQueryKeys.searchAll },
    (previous) => {
      if (!previous) {
        return previous;
      }

      const nextUpcomingEvent =
        previous.upcomingEvent && previous.upcomingEvent.id === itemId
          ? { ...previous.upcomingEvent, isSaved }
          : previous.upcomingEvent;

      const nextResults = previous.results.map((resultItem) =>
        resultItem.id === itemId
          ? { ...resultItem, isSaved }
          : resultItem,
      );

      return {
        ...previous,
        upcomingEvent: nextUpcomingEvent,
        results: nextResults,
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
        popularTracks: previous.popularTracks.map((track) =>
          track.id === itemId ? { ...track, isSaved } : track,
        ),
        events: previous.events.map((eventItem) =>
          eventItem.id === itemId ? { ...eventItem, isSaved } : eventItem,
        ),
      };
    },
  );
}

export function useDiscoverQuery() {
  return useQuery({
    queryKey: musicQueryKeys.discover,
    queryFn: fetchDiscover,
  });
}

export function useSearchQuery(query: string, filter: SearchFilterKey) {
  const trimmedQuery = query.trim();

  return useQuery({
    queryKey: musicQueryKeys.search(trimmedQuery, filter),
    queryFn: () => searchCatalog(trimmedQuery, filter),
    enabled: trimmedQuery.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useArtistProfileQuery(slug: string) {
  return useQuery({
    queryKey: musicQueryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
    enabled: slug.length > 0,
  });
}

export function useToggleFollowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      slug,
      following,
    }: {
      slug: string;
      following?: boolean;
    }) => toggleArtistFollow(slug, following),
    onSuccess: (response) => {
      syncArtistFollowInCache(
        queryClient,
        response.slug,
        response.isFollowing,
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
    mutationFn: ({
      itemId,
      saved,
    }: {
      itemId: string;
      saved?: boolean;
    }) => toggleSavedItem(itemId, saved),
    onSuccess: (response) => {
      syncSavedItemInCache(queryClient, response.itemId, response.isSaved);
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
        (previous) => (previous ? { ...previous, playback } : previous),
      );
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artist(artistSlug),
      });
    },
  });
}
