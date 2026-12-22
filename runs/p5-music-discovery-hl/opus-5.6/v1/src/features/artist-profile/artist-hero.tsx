import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtistHeroProps {
  name: string;
  heroImageKey: AssetKey;
}

export function ArtistHero({ name, heroImageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        accessible={false}
        source={IMAGE_ASSETS[heroImageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.35)']}
        style={styles.scrim}
      />
      <Text
        accessibilityRole="header"
        adjustsFontSizeToFit
        numberOfLines={1}
        style={styles.name}
      >
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    // Matches the 1179x954 hero artwork.
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  scrim: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 140,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
