import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtistHeroProps {
  name: string;
  imageKey: AssetKey;
}

export function ArtistHero({ name, imageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        accessible={false}
        source={IMAGE_ASSETS[imageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(17, 17, 17, 0)', colors.artistBackground]}
        style={styles.gradient}
      />

      <Text
        accessibilityRole="header"
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.4}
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
    width: '100%',
    aspectRatio: 393 / 318,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  gradient: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: '55%',
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
