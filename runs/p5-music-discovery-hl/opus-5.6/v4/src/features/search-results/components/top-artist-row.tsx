import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FollowButton } from '@/components/catalog/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export function TopArtistRow({ artist }: { artist: TopArtistSummary }) {
  return (
    <View style={styles.row}>
      <HapticPressable
        testID={`top-artist-${artist.slug}`}
        accessibilityLabel={`${artist.name}, ${artist.verified ? 'verified ' : ''}${artist.subtitle}`}
        onPress={() =>
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artist.slug } })
        }
        style={styles.artist}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} />

        <View style={styles.details}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? <Icon name="verified" size={12} /> : null}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </HapticPressable>

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  artist: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  details: {
    flex: 1,
    gap: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    ...typography.rowTitle,
    flexShrink: 1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
