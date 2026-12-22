import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistHeroProps {
  artist: ArtistProfileResponse;
}

export function ArtistHero({ artist }: ArtistHeroProps) {
  return (
    <View style={styles.hero}>
      <Image
        accessible={false}
        source={IMAGE_ASSETS[artist.heroImageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.25)']}
        locations={[0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text accessibilityRole="header" numberOfLines={2} style={styles.name}>
        {artist.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenPadding,
    paddingBottom: 8,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
