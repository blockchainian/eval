import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { openSearchResultsFor } from '@/features/search-home/open-search-results';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverArtworkCardProps {
  card: DiscoverCard;
}

export function DiscoverArtworkCard({ card }: DiscoverArtworkCardProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={card.title}
      onPress={() => openSearchResultsFor(card.query)}
      style={styles.card}
    >
      <Image
        accessibilityElementsHidden
        source={IMAGE_ASSETS[card.imageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[colors.scrimTransparent, colors.scrimStrong]}
        locations={[0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text maxFontSizeMultiplier={1.3} style={styles.title}>
        {card.title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 110 / 191,
    justifyContent: 'flex-end',
    padding: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
