import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

const HERO_ASPECT_RATIO = 1179 / 954;

export interface ArtistHeroProps {
  name: string;
  imageKey: AssetKey;
}

export function ArtistHero({ name, imageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      <LinearGradient
        colors={['rgba(0, 0, 0, 0.25)', colors.transparent, colors.transparent, 'rgba(0, 0, 0, 0.45)']}
        locations={[0, 0.22, 0.55, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Text accessibilityRole="header" style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    aspectRatio: HERO_ASPECT_RATIO,
    justifyContent: 'flex-end',
    backgroundColor: colors.surface,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm + 2,
  },
});
