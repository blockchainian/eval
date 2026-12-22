import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseTileProps {
  category: BrowseCategoryTile;
  size: 'compact' | 'tall';
  onPress: () => void;
}

export function BrowseTile({ category, size, onPress }: BrowseTileProps) {
  return (
    <FeedbackPressable
      testID={`browse-tile-${category.id}`}
      accessibilityLabel={category.title}
      onPress={onPress}
      style={[
        styles.tile,
        size === 'tall' ? styles.tallTile : styles.compactTile,
        { backgroundColor: category.backgroundColor },
      ]}
    >
      <Image
        accessible={false}
        source={IMAGE_ASSETS[category.imageKey]}
        contentFit="cover"
        style={[
          styles.artwork,
          size === 'tall' ? styles.tallArtwork : styles.compactArtwork,
        ]}
      />
      <Text style={styles.title}>{category.title}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    // Two equal columns: a third tile never fits beside two 40% bases.
    flexBasis: '40%',
    flexGrow: 1,
    overflow: 'hidden',
    padding: spacing.sm,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  compactTile: {
    minHeight: 64,
  },
  tallTile: {
    minHeight: 106,
  },
  title: {
    ...typography.bodyStrong,
    lineHeight: 22,
    maxWidth: 110,
    color: colors.textPrimary,
  },
  artwork: {
    position: 'absolute',
    borderRadius: radius.xs,
    transform: [{ rotate: '25deg' }],
  },
  compactArtwork: {
    top: 8,
    right: -10,
    width: 57,
    height: 57,
  },
  tallArtwork: {
    top: 30,
    right: -26,
    width: 69,
    height: 69,
  },
});
