import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Alert, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import type { ArtistEventItem, ArtistPopularTrack, SearchResultItem } from '@/types/music';

type MusicButtonProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

export function MusicButton({ style, onPress, ...props }: MusicButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      {...props}
      style={({ pressed }) => [style, pressed && styles.pressed]}
      onPress={(event) => {
        void Haptics.selectionAsync().catch(() => {});
        onPress?.(event);
      }}
    />
  );
}

export function FollowButton({ slug, isFollowing }: { slug: string; isFollowing: boolean }) {
  const follow = useLibraryChange(() => toggleArtistFollow(slug, !isFollowing));
  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <MusicButton
      accessibilityLabel={label}
      accessibilityState={{ selected: isFollowing, disabled: follow.isPending }}
      disabled={follow.isPending}
      onPress={() => follow.mutate()}
      style={styles.follow}
    >
      <Text style={styles.followLabel}>{label}</Text>
    </MusicButton>
  );
}

export function ResultActions({ result }: { result: SearchResultItem }) {
  const save = useLibraryChange(() => toggleSavedItem(result.id, !result.isSaved));

  return (
    <View style={styles.actions}>
      {result.hasOverflowMenu && (
        <LibraryMenu entry={result} onSave={save.mutate} artistSlug={result.artistSlug} />
      )}
      <SaveButton entry={result} onSave={save.mutate} disabled={save.isPending} />
    </View>
  );
}

export function TrackMenu({ track }: { track: ArtistPopularTrack }) {
  const save = useLibraryChange(() => toggleSavedItem(track.id, !track.isSaved));

  return (
    <View style={styles.actions}>
      {track.isSaved && <SaveButton entry={track} onSave={save.mutate} disabled={save.isPending} />}
      <LibraryMenu entry={track} onSave={save.mutate} />
    </View>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  const save = useLibraryChange(() => toggleSavedItem(event.id, !event.isSaved));

  return (
    <View style={styles.event}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.eventInfo}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton entry={event} onSave={save.mutate} disabled={save.isPending} />
    </View>
  );
}

type LibraryActionProps = {
  entry: SearchResultItem | ArtistPopularTrack | ArtistEventItem;
  onSave: () => void;
};

function LibraryMenu({ entry, onSave, artistSlug }: LibraryActionProps & { artistSlug?: string }) {
  function openMenu() {
    const options = [entry.isSaved ? 'Remove from Library' : 'Save to Library'];
    if (artistSlug) {
      options.push('Go to Artist');
    }
    options.push('Cancel');

    ActionSheetIOS.showActionSheetWithOptions(
      { title: entry.title, options, cancelButtonIndex: options.length - 1 },
      (index) => {
        if (index === 0) {
          onSave();
        } else if (index === 1 && artistSlug) {
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artistSlug } });
        }
      },
    );
  }

  return (
    <MusicButton accessibilityLabel={`More options for ${entry.title}`} onPress={openMenu} style={styles.icon}>
      <SymbolView name="ellipsis" size={19} tintColor={artistSlug ? '#bcbabc' : '#888'} />
    </MusicButton>
  );
}

function SaveButton({ entry, onSave, disabled }: LibraryActionProps & { disabled: boolean }) {
  const label = entry.isSaved ? `Remove ${entry.title} from Library` : `Save ${entry.title} to Library`;
  return (
    <MusicButton
      accessibilityLabel={label}
      accessibilityState={{ selected: entry.isSaved, disabled }}
      disabled={disabled}
      style={styles.icon}
      onPress={() => onSave()}
    >
      <SymbolView
        name={entry.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={entry.isSaved ? '#1ED860' : '#bcbabc'}
        size={20}
        weight="medium"
      />
    </MusicButton>
  );
}

function useLibraryChange<T>(mutationFn: () => Promise<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === 'artist' || queryKey[0] === 'search',
    }),
    onError: (error) => Alert.alert('Could not update library', error.message),
  });
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  actions: { flexDirection: 'row' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  follow: {
    borderColor: '#888', borderWidth: 1, borderRadius: 24, minHeight: 33,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15,
  },
  followLabel: { color: 'white', fontSize: 13, fontWeight: '700', letterSpacing: -0.25 },
  event: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingLeft: 16, paddingRight: 3 },
  date: {
    width: 48, minHeight: 48, backgroundColor: '#211e21', alignItems: 'center',
    justifyContent: 'center', borderRadius: 4, borderCurve: 'continuous',
  },
  month: { color: 'white', fontSize: 10, fontWeight: '700' },
  day: { color: 'white', fontSize: 18, fontWeight: '700' },
  eventInfo: { flex: 1, marginLeft: 12, gap: 3 },
  title: { color: 'white', fontSize: 16 },
  subtitle: { color: '#bcbabc', fontSize: 13, letterSpacing: -0.22 },
});
