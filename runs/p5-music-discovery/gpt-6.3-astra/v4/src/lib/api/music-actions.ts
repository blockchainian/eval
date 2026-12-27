import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { toggleArtistFollow, toggleSavedItem, updatePlaybackState } from '@/lib/api/client';

export function useMusicActions() {
  const queryClient = useQueryClient();
  const mutationOptions = {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalog'] }),
    onError: (error: Error) => Alert.alert(error.message),
  };

  const follow = useMutation({
    ...mutationOptions,
    mutationFn: (slug: string) => toggleArtistFollow(slug),
  });
  const library = useMutation({
    ...mutationOptions,
    mutationFn: (itemId: string) => toggleSavedItem(itemId),
  });
  const playback = useMutation({
    ...mutationOptions,
    mutationFn: updatePlaybackState,
  });

  return {
    toggleFollow: follow.mutate,
    toggleSaved: library.mutate,
    changePlayback: playback.mutate,
  };
}
