import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { Alert } from 'react-native';
import { queryKeys } from '@/lib/query/query-keys';

const CATALOG_MUTATION_KEY = ['catalog'];

interface OptimisticChange<TState> {
  previousState: TState;
  nextState: TState;
}

interface OptimisticCatalogMutationOptions<TState> {
  sendState: (state: TState) => Promise<unknown>;
  writeStateToCache: (queryClient: QueryClient, state: TState) => void;
}

/**
 * Shows a catalog change on every screen immediately, sends it to the API in
 * order, and restores the previous state when the request fails.
 */
export function useOptimisticCatalogMutation<TState>({
  sendState,
  writeStateToCache,
}: OptimisticCatalogMutationOptions<TState>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: CATALOG_MUTATION_KEY,
    scope: { id: 'catalog' },
    mutationFn: ({ nextState }: OptimisticChange<TState>) =>
      sendState(nextState),

    onMutate: async ({ nextState }) => {
      // An older response must not overwrite the optimistic state.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: queryKeys.allSearches }),
        queryClient.cancelQueries({ queryKey: queryKeys.allArtists }),
      ]);
      writeStateToCache(queryClient, nextState);
    },

    onError: (_error, { previousState }) => {
      writeStateToCache(queryClient, previousState);
      Alert.alert('Unable to save your change', 'Check your connection and try again.');
    },

    onSettled: async () => {
      // Refetch only after the last queued change, which knows the final state.
      const isLastPendingMutation =
        queryClient.isMutating({ mutationKey: CATALOG_MUTATION_KEY }) === 1;

      if (isLastPendingMutation) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
          queryClient.invalidateQueries({ queryKey: queryKeys.allArtists }),
        ]);
      }
    },
  });
}
