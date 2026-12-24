import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import type { ArtistEventItem } from '@/types/music';
import { colors } from '@/theme';

export function useLibraryMutation<T>(update: (id: string) => Promise<T>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => update(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['catalog'] }),
    onError: () => Alert.alert('Unable to update library', 'Please try again.'),
  });
}

type Artist = { slug: string; isFollowing: boolean };

export function FollowButton({ artist }: { artist: Artist }) {
  const follow = useLibraryMutation(toggleArtistFollow);

  return (
    <Button
      accessibilityState={{ selected: artist.isFollowing }}
      disabled={follow.isPending}
      onPress={() => follow.mutate(artist.slug)}
      style={styles.follow}
    >
      <Text style={styles.followText}>{artist.isFollowing ? 'Following' : 'Follow'}</Text>
    </Button>
  );
}

type SaveProps = { id: string; label: string; isSaved: boolean };

export function SaveButton({ id, label, isSaved }: SaveProps) {
  const save = useLibraryMutation(toggleSavedItem);

  return (
    <Button
      accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${label}`}
      accessibilityState={{ selected: isSaved }}
      style={styles.save}
      disabled={save.isPending}
      onPress={() => save.mutate(id)}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={18}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
      />
    </Button>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>

      <SaveButton id={event.id} label={event.venue} isSaved={event.isSaved} />
    </View>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingLeft: 16, paddingRight: 3 },
  details: { flex: 1, marginLeft: 12, gap: 2 },
  title: { color: 'white', fontSize: 16, lineHeight: 21 },
  subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, letterSpacing: -0.2 },
  date: {
    width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#211e21', borderRadius: 4, borderCurve: 'continuous',
  },
  month: { fontSize: 10, fontWeight: '700', color: 'white' },
  day: { fontSize: 18, fontWeight: '700', color: 'white' },
  save: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  follow: {
    minWidth: 72, minHeight: 32, paddingHorizontal: 14, borderWidth: 1, borderColor: '#868386',
    borderRadius: 20, alignItems: 'center', justifyContent: 'center',
  },
  followText: { fontSize: 13, fontWeight: '700', color: 'white', letterSpacing: -0.3 },
});
