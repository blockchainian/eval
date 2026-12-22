import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleArtistFollow, toggleSavedItem, updatePlaybackState } from '@/lib/api/client';
import type { ArtistProfileResponse } from '@/types/music';

export function useCatalogActions() {
  const client = useQueryClient();

  async function refreshCatalog() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['search'] }),
      client.invalidateQueries({ queryKey: ['artist'] }),
    ]);
  }

  function reportFailure() {
    Alert.alert('Could not update', 'Please try again.');
  }

  const follow = useMutation({
    mutationFn: ({ slug, following }: { slug: string; following: boolean }) => toggleArtistFollow(slug, following),
    onSuccess: refreshCatalog,
    onError: reportFailure,
  });
  const save = useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) => toggleSavedItem(id, saved),
    onSuccess: refreshCatalog,
    onError: reportFailure,
  });
  const playback = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: (state) => {
      client.setQueriesData<ArtistProfileResponse>({ queryKey: ['artist'] }, (profile) => profile && { ...profile, playback: state });
      return client.invalidateQueries({ queryKey: ['artist'] });
    },
    onError: reportFailure,
  });

  return { follow, save, playback };
}
