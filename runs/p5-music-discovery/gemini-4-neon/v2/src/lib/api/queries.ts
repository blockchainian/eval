import {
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

export function useSearchCatalogQuery(
  query: string,
  filter: SearchFilterKey,
) {
  const trimmedQuery = query.trim();

  return useQuery({
    queryKey: musicQueryKeys.search(trimmedQuery, filter),
    queryFn: () => searchCatalog(trimmedQuery, filter),
    enabled: trimmedQuery.length > 0,
  });
}

export function useArtistProfileQuery(slug: string) {
  return useQuery({
    queryKey: musicQueryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
    enabled: slug.length > 0,
  });
}

function updateCachedFollowState(
  queryClient: QueryClient,
  slug: string,
  isFollowing: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: musicQueryKeys.searchRoot },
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

  queryClient.setQueryData<ArtistProfileResponse>(
    musicQueryKeys.artist(slug),
    (previous) => {
      if (!previous) {
        return previous;
      }

      return {
        ...previous,
        isFollowing,
      };
    },
  );
}

function updateCachedSavedItemState(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: musicQueryKeys.searchRoot },
    (previous) => {
      if (!previous) {
        return previous;
      }

      const upcomingEvent =
        previous.upcomingEvent && previous.upcomingEvent.id === itemId
          ? { ...previous.upcomingEvent, isSaved }
          : previous.upcomingEvent;

      const results = previous.results.map((item) =>
        item.id === itemId ? { ...item, isSaved } : item,
      );

      return {
        ...previous,
        upcomingEvent,
        results,
      };
    },
  );

  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: musicQueryKeys.artistRoot },
    (previous) => {
      if (!previous) {
        return previous;
      }

      return {
        ...previous,
        popularTracks: previous.popularTracks.map((track) =>
          track.id === itemId ? { ...track, isSaved } : track,
        ),
        events: previous.events.map((event) =>
          event.id === itemId ? { ...event, isSaved } : event,
        ),
      };
    },
  );
}

export function useToggleArtistFollowMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, following }: { slug: string; following?: boolean }) =>
      toggleArtistFollow(slug, following),
    onSuccess: (response) => {
      updateCachedFollowState(queryClient, response.slug, response.isFollowing);
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artist(response.slug),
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
      updateCachedSavedItemState(queryClient, response.itemId, response.isSaved);
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.searchRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: musicQueryKeys.artistRoot,
      });
    },
  });
}

export function useUpdatePlaybackStateMutation(artistSlug: string) {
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
