import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

interface ArtistHeroHeaderProps {
  artistName: string;
  heroImageKey: AssetKey;
}

export function ArtistHeroHeader({
  artistName,
  heroImageKey,
}: ArtistHeroHeaderProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />

      <LinearGradient
        colors={['rgba(17, 17, 17, 0)', colors.artistBackground]}
        style={styles.bottomGradient}
      />

      <Text
        accessibilityRole="header"
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.4}
        numberOfLines={1}
        style={styles.artistName}
      >
        {artistName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    height: 318,
    justifyContent: 'flex-end',
  },
  bottomGradient: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 170,
  },
  artistName: {
    ...typography.heroTitle,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
});
