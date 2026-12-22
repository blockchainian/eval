import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onPressArtist: (slug: string) => void;
  onToggleFollow: (artist: TopArtistSummary) => void;
  isFollowPending?: boolean;
}

export function TopArtistRow({
  artist,
  onPressArtist,
  onToggleFollow,
  isFollowPending = false,
}: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID={`top-artist-row-${artist.slug}`}
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}`}
        onPress={() => onPressArtist(artist.slug)}
        style={({ pressed }) => [styles.mainPressable, pressed && styles.pressed]}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
        />

        <View style={styles.textBlock}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                size={15}
                tintColor={colors.verifiedBlue}
                style={styles.verifiedBadge}
              />
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {artist.subtitle}
          </Text>
        </View>
      </Pressable>

      <FollowPillButton
        testID={`search-follow-button-${artist.slug}`}
        isFollowing={artist.isFollowing}
        artistName={artist.name}
        disabled={isFollowPending}
        onPress={() => onToggleFollow(artist)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    gap: spacing.md,
  },
  mainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  pressed: {
    opacity: 0.72,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    ...typography.rowTitle,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  verifiedBadge: {
    marginTop: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
