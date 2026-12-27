import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FollowButton } from '@/components/library/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { VerifiedIcon } from '@/components/ui/icons';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
}

export function TopArtistRow({ artist }: TopArtistRowProps) {
  const openArtistProfile = () => {
    router.push({ pathname: '/search/artist/[slug]', params: { slug: artist.slug } });
  };

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={`Open ${artist.name} artist profile`}
        onPress={openArtistProfile}
        style={styles.artistLink}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} contentFit="cover" />

        <View style={styles.details}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? <VerifiedIcon /> : null}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </HapticPressable>

      <FollowButton artist={artist} />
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
  details: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.body,
    flexShrink: 1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
