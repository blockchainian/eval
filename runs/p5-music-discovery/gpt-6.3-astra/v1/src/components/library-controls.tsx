import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Alert, StyleSheet, Text, View } from 'react-native';
import { Action } from '@/components/ui/action';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import { colors } from '@/theme';
import type { ArtistEventItem, TopArtistSummary } from '@/types/music';

type LibraryEntry = Pick<ArtistEventItem, 'id' | 'title' | 'isSaved'>;

function useLibraryMutation(update: () => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: update,
    onSuccess: async () => {
      await Promise.all(['search', 'artist'].map(key => client.invalidateQueries({ queryKey: [key] })));
    },
    onError: () => Alert.alert('Unable to update library', 'Please try again.'),
  });
}

type FollowProps = {
  artist: Pick<TopArtistSummary, 'slug' | 'isFollowing'>;
  compact?: boolean;
};

export function FollowButton({ artist, compact }: FollowProps) {
  const follow = useLibraryMutation(() => toggleArtistFollow(artist.slug, !artist.isFollowing));
  const label = artist.isFollowing ? 'Following' : 'Follow';

  return (
    <Action
      label={label}
      accessibilityState={{ selected: artist.isFollowing }}
      disabled={follow.isPending}
      style={[styles.follow, compact && { minHeight: 32 }]}
      onPress={() => follow.mutate()}
    >
      <Text style={styles.followText}>{label}</Text>
    </Action>
  );
}

function libraryAction(entry: LibraryEntry) {
  return entry.isSaved ? 'Remove from Library' : 'Save to Library';
}

export function SaveButton({ entry }: { entry: LibraryEntry }) {
  const saveEntry = useLibraryMutation(() => toggleSavedItem(entry.id, !entry.isSaved));

  return (
    <Action
      style={styles.icon}
      label={`${libraryAction(entry)}: ${entry.title}`}
      accessibilityState={{ selected: entry.isSaved }}
      disabled={saveEntry.isPending}
      onPress={() => saveEntry.mutate()}
    >
      <SymbolView
        name={entry.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={24}
        tintColor={entry.isSaved ? colors.accent : colors.textSecondary}
      />
    </Action>
  );
}

export function SaveMenu({ entry, artistSlug }: { entry: LibraryEntry; artistSlug?: string }) {
  const saveEntry = useLibraryMutation(() => toggleSavedItem(entry.id, !entry.isSaved));

  function openMenu() {
    const options = [libraryAction(entry)];
    if (artistSlug) {
      options.push('Go to Artist');
    }
    options.push('Cancel');

    ActionSheetIOS.showActionSheetWithOptions(
      { title: entry.title, options, cancelButtonIndex: options.length - 1, userInterfaceStyle: 'dark' },
      index => {
        if (index === 0) {
          saveEntry.mutate();
        } else if (index === 1 && artistSlug) {
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artistSlug } });
        }
      },
    );
  }

  return (
    <Action
      style={styles.icon}
      label={`More options for ${entry.title}`}
      disabled={saveEntry.isPending}
      onPress={openMenu}
    >
      <SymbolView name="ellipsis" size={19} tintColor={colors.textSecondary} />
    </Action>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.event}>
      <View style={styles.calendar}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.description}>
        <Text style={styles.title}>{event.title}</Text>
        <Text numberOfLines={2} style={styles.subtitle}>{event.subtitle}</Text>
      </View>

      <SaveButton entry={event} />
    </View>
  );
}

const styles = StyleSheet.create({
  follow: {
    minHeight: 35, minWidth: 73, paddingHorizontal: 13,
    borderWidth: 1, borderColor: '#929092', borderRadius: 18, borderCurve: 'continuous',
    alignItems: 'center', justifyContent: 'center',
  },
  followText: { color: 'white', fontSize: 13, fontWeight: '700' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  event: { flexDirection: 'row', alignItems: 'center', minHeight: 64, marginRight: -10 },
  calendar: {
    width: 48, minHeight: 48, borderRadius: 4, borderCurve: 'continuous',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#211E21',
  },
  month: { color: 'white', fontSize: 12, fontWeight: '600' },
  day: { color: 'white', fontSize: 20, fontWeight: '800' },
  description: { flex: 1, marginLeft: 12, gap: 3 },
  title: { fontSize: 16, color: 'white', fontWeight: '600' },
  subtitle: { fontSize: 13, color: colors.textSecondary },
});
