import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Alert, StyleSheet, Text } from 'react-native';
import { Action } from '@/components/ui/action';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import { colors } from '@/theme';

type ItemProps = { id: string; title: string; saved: boolean };

function useLibraryMutation(mutationFn: () => Promise<unknown>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['search'] }),
        client.invalidateQueries({ queryKey: ['artist'] }),
      ]);
    },
    onError: (error) => Alert.alert('Unable to update library', error.message),
  });
}

export function FollowButton({ slug, following }: { slug: string; following: boolean }) {
  const follow = useLibraryMutation(() => toggleArtistFollow(slug, !following));
  const label = following ? 'Following' : 'Follow';

  return (
    <Action
      accessibilityLabel={label}
      accessibilityState={{ selected: following, busy: follow.isPending }}
      disabled={follow.isPending}
      onPress={() => follow.mutate()}
      hitSlop={6}
      style={[styles.follow, following && styles.following]}
    >
      <Text style={styles.label}>{label}</Text>
    </Action>
  );
}

export function SaveButton({ id, title, saved }: ItemProps) {
  const save = useLibraryMutation(() => toggleSavedItem(id, !saved));

  return (
    <Action
      accessibilityLabel={saved ? `Remove ${title} from Library` : `Save ${title}`}
      accessibilityState={{ selected: saved, busy: save.isPending }}
      disabled={save.isPending}
      onPress={() => save.mutate()}
      hitSlop={13}
    >
      <SymbolView
        name={saved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={20}
        tintColor={saved ? colors.accent : colors.textSecondary}
      />
    </Action>
  );
}

export function TrackMenu({ id, title, saved, artistSlug }: ItemProps & { artistSlug?: string }) {
  const save = useLibraryMutation(() => toggleSavedItem(id, !saved));

  function openMenu() {
    const options = [saved ? 'Remove from Library' : 'Save to Library'];
    if (artistSlug) {
      options.push('Go to Artist');
    }
    options.push('Cancel');

    ActionSheetIOS.showActionSheetWithOptions(
      { title, options, cancelButtonIndex: options.length - 1, userInterfaceStyle: 'dark' },
      (index) => {
        if (index === 0) {
          save.mutate();
        } else if (index === 1 && artistSlug) {
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artistSlug } });
        }
      },
    );
  }

  return (
    <Action
      accessibilityLabel={`More options for ${title}`}
      disabled={save.isPending}
      hitSlop={10}
      onPress={openMenu}
      style={styles.menu}
    >
      <SymbolView name="ellipsis" size={18} tintColor={artistSlug ? colors.textSecondary : colors.textMuted} />
    </Action>
  );
}

const styles = StyleSheet.create({
  follow: {
    minWidth: 72,
    minHeight: 32,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.75,
    borderColor: '#999',
    borderRadius: 24,
    borderCurve: 'continuous',
  },
  following: { borderColor: colors.textPrimary },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  menu: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});
