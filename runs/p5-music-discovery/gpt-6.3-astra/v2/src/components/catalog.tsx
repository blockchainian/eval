import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { ActionSheetIOS, Alert, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import type { ArtistEventItem, ArtistPopularTrack, SearchResultItem } from '@/types/music';

type ActionProps = {
  label: string;
  children: ReactNode;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function Action({ label, children, onPress, selected, disabled, style }: ActionProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.center, style, pressed && { opacity: 0.55 }]}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
    >
      {children}
    </Pressable>
  );
}

function useCatalogMutation<T>(mutationFn: () => Promise<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all(['search', 'artist'].map(key =>
        client.invalidateQueries({ queryKey: [key] })
      ));
    },
    onError: () => Alert.alert('Unable to update library', 'Please try again.'),
  });
}

export function Follow({ slug, following }: { slug: string; following: boolean }) {
  const follow = useCatalogMutation(() => toggleArtistFollow(slug, !following));
  const label = following ? 'Following' : 'Follow';

  return (
    <Action label={label} selected={following} disabled={follow.isPending}
      onPress={() => follow.mutate()} style={styles.follow}>
      <Text style={styles.bold}>{label}</Text>
    </Action>
  );
}

type LibraryEntry = Pick<SearchResultItem, 'id' | 'title' | 'isSaved'>;

export function SaveButton({ entry }: { entry: LibraryEntry }) {
  const save = useCatalogMutation(() => toggleSavedItem(entry.id, !entry.isSaved));
  return (
    <Action label={`${entry.isSaved ? 'Remove' : 'Save'} ${entry.title}`}
      selected={entry.isSaved} disabled={save.isPending} style={styles.icon}
      onPress={() => save.mutate()}>
      <SymbolView size={24} name={entry.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={entry.isSaved ? '#1ED860' : '#bababa'} />
    </Action>
  );
}

export function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

export function Overflow({ entry }: { entry: ArtistPopularTrack | SearchResultItem }) {
  const save = useCatalogMutation(() => toggleSavedItem(entry.id, !entry.isSaved));
  function showMenu() {
    const options = [entry.isSaved ? 'Remove from Library' : 'Save to Library'];
    if ('artistSlug' in entry) {
      options.push('Go to Artist');
    }
    options.push('Cancel');
    ActionSheetIOS.showActionSheetWithOptions({
      title: entry.title, options, cancelButtonIndex: options.length - 1,
    }, index => {
      if (index === 0) {
        save.mutate();
      } else if (index === 1 && 'artistSlug' in entry) {
        openArtist(entry.artistSlug);
      }
    });
  }

  return (
    <Action label={`More options for ${entry.title}`} disabled={save.isPending}
      onPress={showMenu} style={styles.icon}>
      <SymbolView name="ellipsis" size={20} tintColor="#bababa" />
    </Action>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View style={[styles.center, styles.calendar]}>
        <Text style={styles.bold}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton entry={event} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  icon: { width: 44, height: 44 },
  follow: {
    minWidth: 73, minHeight: 34, paddingHorizontal: 12, borderRadius: 18,
    borderCurve: 'continuous', borderWidth: 1, borderColor: '#aaa',
  },
  bold: { fontSize: 13, color: 'white', fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 12 },
  calendar: { width: 48, height: 48, backgroundColor: '#211E21', borderRadius: 4, borderCurve: 'continuous' },
  day: { fontSize: 20, fontWeight: '700', color: 'white' },
  details: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '600', color: 'white' },
  subtitle: { fontSize: 13, color: '#b3b3b3' },
});
