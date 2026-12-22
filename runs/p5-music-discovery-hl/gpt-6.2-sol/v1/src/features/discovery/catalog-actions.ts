import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ActionSheetIOS, Alert, Platform } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';

export function useCatalogActions() {
  const client = useQueryClient();

  async function refreshCatalog() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['search'] }),
      client.invalidateQueries({ queryKey: ['artist'] }),
    ]);
  }

  const follow = useMutation({
    mutationFn: (slug: string) => toggleArtistFollow(slug),
    scope: { id: 'artist-follow' },
    onSuccess: refreshCatalog,
    onError: () => Alert.alert('Unable to update follow status'),
  });
  const save = useMutation({
    mutationFn: (itemId: string) => toggleSavedItem(itemId),
    scope: { id: 'library-save' },
    onSuccess: refreshCatalog,
    onError: () => Alert.alert('Unable to update your library'),
  });

  return { follow: follow.mutate, save: save.mutate };
}

export function showMenu(title: string, actions: { label: string; run: () => void }[]) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: [...actions.map(({ label }) => label), 'Cancel'], cancelButtonIndex: actions.length, userInterfaceStyle: 'dark' },
      (index) => actions[index]?.run(),
    );
  } else {
    Alert.alert(title, undefined, [
      ...actions.map(({ label, run }) => ({ text: label, onPress: run })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
}

export function saveAction(saved: boolean, run: () => void) {
  return { label: saved ? 'Remove from Library' : 'Save to Library', run };
}
