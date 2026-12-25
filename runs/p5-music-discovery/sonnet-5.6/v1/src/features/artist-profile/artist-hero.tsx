import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ArtistBackButton } from '@/features/artist-profile/artist-back-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { AssetKey } from '@/types/music';

export const HERO_HEIGHT = 318;

interface ArtistHeroProps {
  artistName: string;
  heroImageKey: AssetKey;
}

export function ArtistHero({ artistName, heroImageKey }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        source={IMAGE_ASSETS[heroImageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(17, 17, 17, 0)', 'rgba(17, 17, 17, 0.45)', colors.artistBackground]}
        locations={[0, 0.6, 1]}
        style={styles.scrim}
      />

      <Text accessibilityRole="header" style={styles.name}>
        {artistName}
      </Text>

      <ArtistBackButton />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    minHeight: HERO_HEIGHT,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: '55%',
  },
  name: {
    paddingHorizontal: 16,
    color: colors.textPrimary,
    fontSize: 52,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
});
