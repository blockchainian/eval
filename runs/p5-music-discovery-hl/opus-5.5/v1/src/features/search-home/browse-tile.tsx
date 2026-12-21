import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { radius, spacing, typography, colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseTileProps {
  tile: BrowseCategoryTile;
  height: number;
  onPress: (tile: BrowseCategoryTile) => void;
}

/**
 * Solid-color category tile with its artwork tilted into the bottom-right corner.
 */
export function BrowseTile({ tile, height, onPress }: BrowseTileProps) {
  return (
    <HapticPressable
      testID={`browse-tile-${tile.id}`}
      accessibilityRole="button"
      accessibilityLabel={tile.title}
      onPress={() => onPress(tile)}
      pressedOpacity={0.75}
      style={[styles.tile, { height, backgroundColor: tile.backgroundColor }]}
    >
      <View style={styles.artworkWrap} pointerEvents="none">
        <Image
          source={IMAGE_ASSETS[tile.imageKey]}
          style={styles.artwork}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {tile.title}
      </Text>
    </HapticPressable>
  );
}

const ARTWORK_SIZE = 58;

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm + 2,
  },
  title: {
    ...typography.tileTitle,
    color: colors.textPrimary,
    maxWidth: '68%',
  },
  artworkWrap: {
    position: 'absolute',
    right: -12,
    bottom: -4,
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    transform: [{ rotate: '25deg' }],
    borderRadius: radius.xs,
  },
  artwork: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: radius.xs,
  },
});
