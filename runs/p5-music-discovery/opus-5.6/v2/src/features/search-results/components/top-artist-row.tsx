import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FollowButton } from '@/components/catalog/follow-button';
import { openArtistProfile } from '@/features/search-results/open-artist-profile';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export function TopArtistRow({ artist }: { artist: TopArtistSummary }) {
  const spokenName = artist.verified ? `${artist.name}, verified` : artist.name;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${spokenName}, ${artist.subtitle}`}
        onPress={() => openArtistProfile(artist.slug)}
        style={({ pressed }) => [styles.artist, pressed && styles.pressed]}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          contentFit="cover"
          style={styles.avatar}
        />

        <View style={styles.titles}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified && (
              <SymbolView
                name="checkmark.seal.fill"
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
                size={16}
              />
            )}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </Pressable>

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        style={styles.followButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  artist: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.rowTitle,
    fontWeight: '700',
    flexShrink: 1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  followButton: {
    minWidth: 73,
    minHeight: 35,
  },
});
