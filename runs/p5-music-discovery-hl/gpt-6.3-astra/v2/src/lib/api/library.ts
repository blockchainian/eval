import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from './client';

function useLibraryChange<T>(mutationFn: (change: T) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all(
        ['search', 'artist'].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    },
    onError: (error) => Alert.alert('Unable to update library', error.message),
  });
}

export function useSaveItem() {
  const { mutate } = useLibraryChange(({ id, saved }: { id: string; saved: boolean }) =>
    toggleSavedItem(id, saved),
  );
  return (id: string, saved: boolean) => mutate({ id, saved });
}

export function useFollowArtist() {
  return useLibraryChange(({ slug, following }: { slug: string; following: boolean }) =>
    toggleArtistFollow(slug, following),
  );
}
