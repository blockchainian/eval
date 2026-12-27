import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import type { SearchResultItem, TopArtistSummary } from '@/types/music';

export function useToggleSaved() {
  return useLibraryMutation(({ id, isSaved }: Pick<SearchResultItem, 'id' | 'isSaved'>) =>
    toggleSavedItem(id, !isSaved),
  );
}

export function useToggleFollow() {
  return useLibraryMutation(({ slug, isFollowing }: Pick<TopArtistSummary, 'slug' | 'isFollowing'>) =>
    toggleArtistFollow(slug, !isFollowing),
  );
}

function useLibraryMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ['search'] }),
      client.invalidateQueries({ queryKey: ['artist'] }),
    ]),
    onError: (error) => Alert.alert('Unable to update library', error.message),
  });
}
