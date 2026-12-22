import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from './client';

export function useCatalogMutations() {
  const queryClient = useQueryClient();

  async function refreshCatalog() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['search'] }),
      queryClient.invalidateQueries({ queryKey: ['artist'] }),
    ]);
  }

  function reportMutationError() {
    Alert.alert('Could not update your library', 'Please try again.');
  }

  const follow = useMutation({
    mutationFn: ({ slug, following }: { slug: string; following: boolean }) =>
      toggleArtistFollow(slug, following),
    onSuccess: refreshCatalog,
    onError: reportMutationError,
  });

  const save = useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) => toggleSavedItem(id, saved),
    onSuccess: refreshCatalog,
    onError: reportMutationError,
  });

  return { follow, save };
}
