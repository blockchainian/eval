import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { isMusicStateQuery } from '@/lib/api/music-cache';

const MUSIC_STATE_MUTATION_KEY = ['music-state'];

interface OptimisticMusicMutationOptions<Variables> {
  sendRequest: (variables: Variables) => Promise<unknown>;
  patchCache: (queryClient: QueryClient, variables: Variables) => void;
}

/**
 * Applies a follow, saved, or playback change to every cached screen at once,
 * then reconciles with the server when the last pending change settles.
 */
export function useOptimisticMusicMutation<Variables>({
  sendRequest,
  patchCache,
}: OptimisticMusicMutationOptions<Variables>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: MUSIC_STATE_MUTATION_KEY,
    // A shared scope sends rapid toggles to the server in tap order.
    scope: { id: 'music-state' },
    mutationFn: sendRequest,

    onMutate: async (variables: Variables) => {
      // First loads keep running: cancelling them would leave a screen without data.
      await queryClient.cancelQueries({
        predicate: (query) =>
          isMusicStateQuery(query) && query.state.data !== undefined,
      });

      const previousQueries = queryClient.getQueriesData({
        predicate: isMusicStateQuery,
      });
      patchCache(queryClient, variables);

      return { previousQueries };
    },

    onError: (_error, _variables, context) => {
      for (const [queryKey, previousPayload] of context?.previousQueries ?? []) {
        queryClient.setQueryData(queryKey, previousPayload);
      }
      Alert.alert('Something went wrong', 'Your change was not saved. Try again.');
    },

    onSettled: () => {
      const pendingMutationCount = queryClient.isMutating({
        mutationKey: MUSIC_STATE_MUTATION_KEY,
      });
      if (pendingMutationCount === 1) {
        void queryClient.invalidateQueries({ predicate: isMusicStateQuery });
      }
    },
  });
}
