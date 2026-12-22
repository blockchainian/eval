import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export const HERO_HEIGHT = 318;

export interface ArtistHeroProps {
  name: string;
  imageKey: AssetKey;
}

/** Edge-to-edge portrait that fades into the canvas, with the artist name. */
export function ArtistHero({ name, imageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[imageKey]}
        contentFit="cover"
        contentPosition="top"
        accessible={false}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.55)', colors.artistBackground]}
        locations={[0.35, 0.75, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text
        style={styles.name}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        accessibilityRole="header"
      >
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: HERO_HEIGHT,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.artistBackground,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
