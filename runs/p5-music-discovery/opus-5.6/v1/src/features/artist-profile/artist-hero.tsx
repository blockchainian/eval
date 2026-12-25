import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtistHeroProps {
  name: string;
  heroImageKey: AssetKey;
}

export function ArtistHero({ name, heroImageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        contentFit="cover"
        contentPosition="top"
        accessible={false}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[colors.artistBackgroundTransparent, colors.artistBackground]}
        style={styles.gradient}
      />

      <Text
        accessibilityRole="header"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.name}
      >
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 318,
    justifyContent: 'flex-end',
  },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 170,
  },
  name: {
    paddingHorizontal: spacing.lg,
    fontSize: 50,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: colors.textPrimary,
  },
});
