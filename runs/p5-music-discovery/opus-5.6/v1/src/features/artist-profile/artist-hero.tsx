import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export const ARTIST_HERO_HEIGHT = 318;

export interface ArtistHeroProps {
  artistName: string;
  heroImageKey: AssetKey;
}

export function ArtistHero({ artistName, heroImageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <LinearGradient
        colors={['rgba(17, 17, 17, 0)', colors.artistBackground]}
        locations={[0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text
        accessibilityRole="header"
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.4}
        numberOfLines={1}
        style={styles.name}
      >
        {artistName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: ARTIST_HERO_HEIGHT,
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenGutter,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
