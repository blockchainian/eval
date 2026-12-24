import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FollowButton, IconButton, SaveButton } from '@/components/ui/music-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchResultItem, TopArtistSummary } from '@/types/music';

interface TopArtistRowProps {
  artist: TopArtistSummary;
  onOpenArtist: () => void;
  onToggleFollow: () => void;
  followPending: boolean;
}

export function TopArtistRow({ artist, onOpenArtist, onToggleFollow, followPending }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID="top-artist"
        accessibilityRole="button"
        accessibilityLabel={artist.verified ? `${artist.name}, Verified artist` : artist.name}
        style={({ pressed }) => [styles.artistLink, pressed && styles.pressed]}
        onPress={onOpenArtist}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} />
        <View style={styles.details}>
          <View style={styles.artistTitle}>
            <Text numberOfLines={1} style={styles.artistName}>{artist.name}</Text>
            {artist.verified && (
              <SymbolView
                accessible={false}
                name="checkmark.seal.fill"
                size={15}
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
              />
            )}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </Pressable>

      <FollowButton isFollowing={artist.isFollowing} onPress={onToggleFollow} disabled={followPending} />
    </View>
  );
}

interface SearchResultRowProps {
  result: SearchResultItem;
  onToggleSave: () => void;
  onOpenMenu: () => void;
  savePending: boolean;
}

export function SearchResultRow({ result, onToggleSave, onOpenMenu, savePending }: SearchResultRowProps) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>{result.title}</Text>
        <Text numberOfLines={1} style={styles.subtitle}>{result.subtitle}</Text>
      </View>

      {result.hasOverflowMenu && (
        <IconButton name="ellipsis" label={`More options for ${result.title}`} onPress={onOpenMenu} />
      )}
      <SaveButton title={result.title} isSaved={result.isSaved} onPress={onToggleSave} disabled={savePending} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  artistLink: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 3,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    gap: 3,
  },
  artistTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  artistName: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.72,
  },
});
