import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
}

export function TopArtistRow({ artist }: TopArtistRowProps) {
  const openArtistProfile = () => {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug: artist.slug },
    });
  };

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={`Open ${artist.name} artist page`}
        accessibilityHint={artist.verified ? 'Verified artist' : undefined}
        onPress={openArtistProfile}
        style={styles.artistLink}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          contentFit="cover"
          style={styles.avatar}
        />

        <View style={styles.titles}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified && (
              <SymbolView
                name="checkmark.seal.fill"
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
                size={13}
              />
            )}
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
  },
  titles: {
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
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
