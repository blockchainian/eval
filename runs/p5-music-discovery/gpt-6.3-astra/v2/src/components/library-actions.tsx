import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, StyleSheet, Text, View } from 'react-native';
import { MusicButton } from '@/components/ui/music-button';
import { useToggleFollow, useToggleSaved } from '@/hooks/use-library';
import { colors } from '@/theme';
import type { ArtistEventItem, SearchResultItem, TopArtistSummary } from '@/types/music';

type LibraryItem = Pick<SearchResultItem, 'id' | 'title' | 'isSaved'>;
type FollowableArtist = Pick<TopArtistSummary, 'slug' | 'isFollowing'>;

export function FollowButton({ artist }: { artist: FollowableArtist }) {
  const follow = useToggleFollow();
  const label = artist.isFollowing ? 'Following' : 'Follow';

  return (
    <MusicButton
      accessibilityLabel={label}
      accessibilityState={{ selected: artist.isFollowing }}
      hitSlop={6}
      style={styles.follow}
      disabled={follow.isPending}
      onPress={() => follow.mutate(artist)}
    >
      <Text style={styles.followLabel}>{label}</Text>
    </MusicButton>
  );
}

export function LibraryMenu({ item, onGoToArtist }: {
  item: LibraryItem;
  onGoToArtist?: () => void;
}) {
  const saved = useToggleSaved();

  function showMenu() {
    const options = [item.isSaved ? 'Remove from Library' : 'Save to Library'];
    if (onGoToArtist) {
      options.push('Go to Artist');
    }
    options.push('Cancel');

    ActionSheetIOS.showActionSheetWithOptions(
      { options, cancelButtonIndex: options.length - 1, title: item.title },
      (index) => {
        if (index === 0) {
          saved.mutate(item);
        } else if (index === 1 && onGoToArtist) {
          onGoToArtist();
        }
      },
    );
  }

  return (
    <MusicButton
      accessibilityLabel={`More options for ${item.title}`}
      style={styles.icon}
      disabled={saved.isPending}
      onPress={showMenu}
    >
      <SymbolView name="ellipsis" size={18} tintColor={colors.textSecondary} />
    </MusicButton>
  );
}

export function SaveButton({ item }: { item: LibraryItem }) {
  const saved = useToggleSaved();
  const label = item.isSaved
    ? `Remove ${item.title} from Library`
    : `Save ${item.title} to Library`;

  return (
    <MusicButton
      accessibilityLabel={label}
      accessibilityState={{ selected: item.isSaved }}
      style={styles.icon}
      disabled={saved.isPending}
      onPress={() => saved.mutate(item)}
    >
      <SymbolView
        name={item.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={18}
        tintColor={item.isSaved ? colors.accent : colors.textSecondary}
      />
    </MusicButton>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.event}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.eventDetails}>
        <Text style={styles.eventTitle}>{event.title}</Text>
        <Text style={styles.subtitle} numberOfLines={2}>{event.subtitle}</Text>
      </View>
      <SaveButton item={event} />
    </View>
  );
}

const styles = StyleSheet.create({
  follow: {
    minWidth: 72,
    minHeight: 33,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: '#898689',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followLabel: { color: 'white', fontWeight: '700', fontSize: 13 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 3,
    paddingVertical: 8,
  },
  date: {
    width: 48,
    minHeight: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  month: { color: 'white', fontSize: 10, fontWeight: '700' },
  day: { color: 'white', fontSize: 18, fontWeight: '700' },
  eventDetails: { flex: 1, marginLeft: 12 },
  eventTitle: { color: 'white', fontSize: 16, lineHeight: 21 },
  subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
});
