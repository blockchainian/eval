import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useFollowArtist, useSaveItem } from '@/lib/api/library';
import type { ArtistEventItem } from '@/types/music';

export function Button({ onPress, style, ...props }: PressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && { opacity: 0.6 },
      ]}
      onPress={(event) => {
        void Haptics.selectionAsync().catch(() => {});
        onPress?.(event);
      }}
    />
  );
}

export function LoadState({ error, retry }: { error: Error | null; retry: () => void }) {
  return (
    <View style={styles.status}>
      {error ? (
        <>
          <Text style={styles.subtitle}>Unable to load. {error.message}</Text>
          <Button onPress={retry} style={styles.retry}>
            <Text style={styles.title}>Try again</Text>
          </Button>
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="Loading" color="white" />
      )}
    </View>
  );
}

export function FollowButton({ artist }: { artist: { slug: string; isFollowing: boolean } }) {
  const follow = useFollowArtist();
  const label = artist.isFollowing ? 'Following' : 'Follow';
  return (
    <Button
      accessibilityLabel={label}
      accessibilityState={{ selected: artist.isFollowing, disabled: follow.isPending }}
      disabled={follow.isPending}
      hitSlop={6}
      style={styles.follow}
      onPress={() => follow.mutate({ slug: artist.slug, following: !artist.isFollowing })}
    >
      <Text style={styles.bold}>{label}</Text>
    </Button>
  );
}

export function SaveButton({ entry }: { entry: { id: string; title: string; isSaved: boolean } }) {
  const saveItem = useSaveItem();
  return (
    <Button
      accessibilityLabel={
        entry.isSaved ? `Remove ${entry.title} from Library` : `Save ${entry.title} to Library`
      }
      accessibilityState={{ selected: entry.isSaved }}
      style={styles.save}
      onPress={() => saveItem(entry.id, !entry.isSaved)}
    >
      <SymbolView
        name={entry.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={18}
        tintColor={entry.isSaved ? '#1ED860' : '#bcbabc'}
      />
    </Button>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.event}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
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
  status: { padding: 32, alignItems: 'center' },
  retry: { padding: 14 },
  follow: {
    borderWidth: 1,
    borderColor: '#817e81',
    borderRadius: 24,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    minHeight: 33,
    justifyContent: 'center',
  },
  bold: { color: 'white', fontWeight: '700', fontSize: 13 },
  save: { width: 44, height: 44, marginRight: -13, alignItems: 'center', justifyContent: 'center' },
  event: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
  date: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#211e21',
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  month: { fontSize: 10, color: 'white', fontWeight: '700' },
  day: { fontSize: 18, color: 'white', fontWeight: '700' },
  details: { marginLeft: 12, flex: 1, gap: 3 },
  title: { color: 'white', fontSize: 16 },
  subtitle: { color: '#bcbabc', fontSize: 13 },
});
