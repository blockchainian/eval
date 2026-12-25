import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

interface TopArtistRowProps {
  artist: TopArtistSummary;
  onPressArtist: (slug: string) => void;
  onToggleFollow: (slug: string) => void;
  isFollowPending: boolean;
}

export function TopArtistRow({
  artist,
  onPressArtist,
  onToggleFollow,
  isFollowPending,
}: TopArtistRowProps) {
  return (
    <Pressable
      testID="top-artist-row"
      accessibilityRole="button"
      accessibilityLabel={`${artist.name}, ${artist.subtitle}`}
      onPress={() => onPressArtist(artist.slug)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Image
        source={IMAGE_ASSETS[artist.imageKey]}
        style={styles.avatar}
        contentFit="cover"
      />

      <View style={styles.meta}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {artist.name}
          </Text>

          {artist.verified ? (
            <SymbolView
              name="checkmark.seal.fill"
              tintColor={colors.verifiedBlue}
              size={16}
            />
          ) : null}
        </View>

        <Text style={styles.subtitle} numberOfLines={1}>
          {artist.subtitle}
        </Text>
      </View>

      <FollowPillButton
        testID="top-artist-follow-button"
        isFollowing={artist.isFollowing}
        artistName={artist.name}
        disabled={isFollowPending}
        onPress={() => onToggleFollow(artist.slug)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  rowPressed: {
    opacity: 0.75,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  meta: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.md,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
