import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtistHeroProps {
  name: string;
  imageKey: AssetKey;
}

const HERO_ASPECT_RATIO = 954 / 1179;

export function ArtistHero({ name, imageKey }: ArtistHeroProps) {
  const { width } = useWindowDimensions();

  return (
    <View style={{ height: Math.round(width * HERO_ASPECT_RATIO) }}>
      <Image
        source={IMAGE_ASSETS[imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />
      <LinearGradient
        colors={[colors.transparent, 'rgba(0, 0, 0, 0.35)']}
        locations={[0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text
        style={styles.name}
        numberOfLines={1}
        adjustsFontSizeToFit
        accessibilityRole="header"
      >
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  name: {
    ...typography.artistHero,
    color: colors.textPrimary,
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xs,
  },
});
