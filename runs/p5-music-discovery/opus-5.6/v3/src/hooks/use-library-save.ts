import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

const LIBRARY_SAVE_MUTATION_KEY = ['library-save'];

interface LibrarySaveChange {
  itemId: string;
  saved: boolean;
}

function applyLibrarySave<Saveable extends { id: string; isSaved: boolean }>(
  saveable: Saveable,
  { itemId, saved }: LibrarySaveChange,
): Saveable {
  return saveable.id === itemId ? { ...saveable, isSaved: saved } : saveable;
}

function writeLibrarySaveToCache(
  queryClient: QueryClient,
  change: LibrarySaveChange,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.allSearches },
    (search) =>
      search && {
        ...search,
        upcomingEvent:
          search.upcomingEvent &&
          applyLibrarySave(search.upcomingEvent, change),
        results: search.results.map((result) =>
          applyLibrarySave(result, change),
        ),
      },
  );

  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.allArtists },
    (artist) =>
      artist && {
        ...artist,
        popularTracks: artist.popularTracks.map((track) =>
          applyLibrarySave(track, change),
        ),
        events: artist.events.map((event) => applyLibrarySave(event, change)),
      },
  );
}

/** Saves or removes a library item, updating every cached screen optimistically. */
export function useLibrarySave() {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: LIBRARY_SAVE_MUTATION_KEY,
    scope: { id: 'library-save' },
    mutationFn: ({ itemId, saved }: LibrarySaveChange) =>
      toggleSavedItem(itemId, saved),
    onMutate: async (change) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.allArtists }),
      ]);
      writeLibrarySaveToCache(queryClient, change);
    },
    onError: (_error, change) => {
      writeLibrarySaveToCache(queryClient, {
        ...change,
        saved: !change.saved,
      });
      Alert.alert('Could not update your library', 'Please try again.');
    },
    onSettled: async () => {
      // Later queued changes refetch once they settle.
      if (
        queryClient.isMutating({ mutationKey: LIBRARY_SAVE_MUTATION_KEY }) > 1
      ) {
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allArtists }),
      ]);
    },
  });

  return { setLibrarySaved: mutate };
}
