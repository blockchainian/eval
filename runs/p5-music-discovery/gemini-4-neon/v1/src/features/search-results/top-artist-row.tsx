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
  onToggleFollow: (slug: string) => void;
  isFollowPending?: boolean;
}

export function TopArtistRow({
  artist,
  onPressArtist,
  onToggleFollow,
  isFollowPending = false,
}: TopArtistRowProps) {
  return (
    <View style={styles.container}>
      <Pressable
        testID="top-artist-row"
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}`}
        onPress={() => onPressArtist(artist.slug)}
        style={({ pressed }) => [styles.artistButton, pressed && styles.pressed]}
      >
        <View style={styles.avatarFrame}>
          <Image
            source={IMAGE_ASSETS[artist.imageKey]}
            style={styles.avatarImage}
            contentFit="cover"
            accessible={false}
          />
        </View>

        <View style={styles.metaColumn}>
          <View style={styles.nameRow}>
            <Text style={styles.artistName} numberOfLines={1}>
              {artist.name}
            </Text>

            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                size={15}
                tintColor={colors.verifiedBlue}
              />
            ) : null}
          </View>

          <Text style={styles.subtitle} numberOfLines={1}>
            {artist.subtitle}
          </Text>
        </View>
      </Pressable>

      <FollowPillButton
        testID="top-artist-follow-button"
        isFollowing={artist.isFollowing}
        artistName={artist.name}
        compact
        disabled={isFollowPending}
        onPress={() => onToggleFollow(artist.slug)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  artistButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarFrame: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  metaColumn: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  artistName: {
    ...typography.rowTitle,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  pressed: {
    opacity: 0.72,
  },
});
