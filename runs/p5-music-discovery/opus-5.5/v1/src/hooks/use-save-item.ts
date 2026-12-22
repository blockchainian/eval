import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

interface SaveInput {
  itemId: string;
  saved: boolean;
}

function patchSaved<T extends { id: string; isSaved: boolean }>(
  items: T[],
  itemId: string,
  isSaved: boolean,
): T[] {
  return items.map((item) => (item.id === itemId ? { ...item, isSaved } : item));
}

function applySavedState(
  queryClient: QueryClient,
  itemId: string,
  isSaved: boolean,
): void {
  queryClient.setQueriesData<SearchResponse>(
    { queryKey: queryKeys.searchRoot },
    (data) => {
      if (!data) {
        return data;
      }

      const upcomingEvent =
        data.upcomingEvent?.id === itemId
          ? { ...data.upcomingEvent, isSaved }
          : data.upcomingEvent;

      return {
        ...data,
        upcomingEvent,
        results: patchSaved(data.results, itemId, isSaved),
      };
    },
  );

  queryClient.setQueriesData<ArtistProfileResponse>(
    { queryKey: queryKeys.artistRoot },
    (data) => {
      if (!data) {
        return data;
      }

      return {
        ...data,
        popularTracks: patchSaved(data.popularTracks, itemId, isSaved),
        events: patchSaved(data.events, itemId, isSaved),
      };
    },
  );
}

/** Saves or removes a library item and keeps every cached screen in sync. */
export function useSaveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: SaveInput) => toggleSavedItem(itemId, saved),
    onMutate: ({ itemId, saved }) => {
      applySavedState(queryClient, itemId, saved);
    },
    onSuccess: (response) => {
      applySavedState(queryClient, response.itemId, response.isSaved);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.searchRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.artistRoot });
    },
  });
}
