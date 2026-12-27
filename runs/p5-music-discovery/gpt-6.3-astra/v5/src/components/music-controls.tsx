import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Alert, Pressable, type PressableProps, StyleSheet, Text, View } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import { colors } from '@/theme';

type Artist = { slug: string; isFollowing: boolean };
type LibraryEntry = { id: string; title: string; isSaved: boolean; venue?: string };

export function MusicButton({ onPress, style, ...props }: PressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      {...props}
      onPress={(event) => {
        void Haptics.selectionAsync().catch(() => {});
        onPress?.(event);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && styles.pressed,
      ]}
    />
  );
}

export function useArtistFollow(artist: Artist) {
  return useLibraryMutation(() => toggleArtistFollow(artist.slug, !artist.isFollowing));
}

export function FollowButton({ artist }: { artist: Artist }) {
  const follow = useArtistFollow(artist);
  const label = artist.isFollowing ? 'Following' : 'Follow';

  return (
    <MusicButton
      style={styles.follow}
      accessibilityLabel={label}
      accessibilityState={{ selected: artist.isFollowing, disabled: follow.isPending }}
      disabled={follow.isPending}
      onPress={() => follow.mutate()}
    >
      <Text style={styles.followLabel}>{label}</Text>
    </MusicButton>
  );
}

export function SaveButton({ entry }: { entry: LibraryEntry }) {
  const saveEntry = useLibraryMutation(() => toggleSavedItem(entry.id, !entry.isSaved));
  const name = entry.venue ? `${entry.title} at ${entry.venue}` : entry.title;

  return (
    <MusicButton
      style={styles.icon}
      hitSlop={0}
      accessibilityLabel={`${entry.isSaved ? 'Remove' : 'Save'} ${name}`}
      accessibilityState={{ selected: entry.isSaved, disabled: saveEntry.isPending }}
      disabled={saveEntry.isPending}
      onPress={() => saveEntry.mutate()}
    >
      <SymbolView
        name={entry.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={20}
        tintColor={entry.isSaved ? colors.accent : colors.textSecondary}
      />
    </MusicButton>
  );
}

export function OverflowButton({ entry }: { entry: LibraryEntry & { artistSlug?: string } }) {
  const saveEntry = useLibraryMutation(() => toggleSavedItem(entry.id, !entry.isSaved));

  function showMenu() {
    const { artistSlug } = entry;
    const options = [entry.isSaved ? 'Remove from Library' : 'Save to Library'];
    if (artistSlug) {
      options.push('Go to Artist');
    }
    options.push('Cancel');

    ActionSheetIOS.showActionSheetWithOptions(
      { options, cancelButtonIndex: options.length - 1, title: entry.title },
      (index) => {
        if (index === 0) {
          saveEntry.mutate();
        } else if (index === 1 && artistSlug) {
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artistSlug } });
        }
      },
    );
  }

  return (
    <View style={styles.actions}>
      {!entry.artistSlug && entry.isSaved && <SaveButton entry={entry} />}
      <MusicButton
        style={styles.icon}
        hitSlop={0}
        accessibilityLabel={`More options for ${entry.title}`}
        onPress={showMenu}
      >
        <SymbolView name="ellipsis" size={20} tintColor={colors.textSecondary} />
      </MusicButton>
    </View>
  );
}

function useLibraryMutation<T>(mutationFn: () => Promise<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['search'] }),
        client.invalidateQueries({ queryKey: ['artist'] }),
      ]);
    },
    onError: () => Alert.alert('Unable to update library.'),
  });
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  follow: {
    minWidth: 72,
    minHeight: 33,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderCurve: 'continuous',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#898789',
  },
  followLabel: { color: colors.textPrimary, fontSize: 13, letterSpacing: -0.25, fontWeight: '700' },
  actions: { flexDirection: 'row' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
