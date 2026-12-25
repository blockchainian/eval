import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const ARTWORK_SIZE = 68;
const ARTWORK_CENTER_FROM_RIGHT = 11;

const TILE_LAYOUTS = {
  compact: { minHeight: 64, artworkCenterY: 36 },
  regular: { minHeight: 106, artworkCenterY: 64 },
} as const;

export type BrowseTileSize = keyof typeof TILE_LAYOUTS;

export interface BrowseTileProps {
  tile: BrowseCategoryTile;
  size: BrowseTileSize;
  width: number;
  onPress: () => void;
}

export function BrowseTile({ tile, size, width, onPress }: BrowseTileProps) {
  const { minHeight, artworkCenterY } = TILE_LAYOUTS[size];

  return (
    <HapticPressable
      testID={`browse-tile-${tile.id}`}
      accessibilityLabel={tile.title}
      onPress={onPress}
      style={[styles.tile, { width, minHeight, backgroundColor: tile.backgroundColor }]}
    >
      <Image
        source={IMAGE_ASSETS[tile.imageKey]}
        contentFit="cover"
        accessible={false}
        style={[styles.artwork, { top: artworkCenterY - ARTWORK_SIZE / 2 }]}
      />
      <Text style={styles.title}>{tile.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    paddingLeft: spacing.sm,
    // Keeps the title clear of the artwork.
    paddingRight: 52,
    borderRadius: 5,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  artwork: {
    position: 'absolute',
    right: ARTWORK_CENTER_FROM_RIGHT - ARTWORK_SIZE / 2,
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: 3,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
