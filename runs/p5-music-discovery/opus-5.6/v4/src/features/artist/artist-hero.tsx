import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistBackButton } from '@/features/artist/artist-back-button';
import { ArtistControls } from '@/features/artist/artist-controls';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistHeroProps {
  artist: ArtistProfileResponse;
}

export function ArtistHero({ artist }: ArtistHeroProps) {
  const { top } = useSafeAreaInsets();

  return (
    <>
      <View style={styles.hero}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />

        <View style={[styles.backButton, { top: top - 13 }]}>
          <ArtistBackButton />
        </View>

        <Text accessibilityRole="header" style={styles.name}>
          {artist.name}
        </Text>
      </View>

      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <ArtistControls artist={artist} />
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
  },
  backButton: {
    position: 'absolute',
    left: 10,
  },
  name: {
    ...typography.heroTitle,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    color: colors.textPrimary,
  },
  monthlyListeners: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    marginTop: 10,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textSecondary,
  },
});
