import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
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
        source={IMAGE_ASSETS[imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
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
    width: '100%',
    aspectRatio: 1179 / 954,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
});
