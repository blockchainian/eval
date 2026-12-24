import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleArtistFollow } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

export function useFollowArtist(artistSlug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (following: boolean) => toggleArtistFollow(artistSlug, following),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allSearches }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allArtists }),
      ]),
    onError: (error) => Alert.alert('Could not update follow', error.message),
  });
}
