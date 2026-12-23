import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { openSearchResults } from '@/features/discover/open-search-results';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

interface BrowseCategoryGridProps {
  tiles: BrowseCategoryTile[];
  tileHeight: number;
  /** Distance from the tile's top edge to the tilted artwork, before rotation. */
  artworkTop: number;
}

/** Two-column grid of colored tiles with tilted artwork cropped by the tile edge. */
export function BrowseCategoryGrid({ tiles, tileHeight, artworkTop }: BrowseCategoryGridProps) {
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <HapticPressable
          key={tile.id}
          accessibilityLabel={tile.title}
          onPress={() => openSearchResults(tile.query)}
          style={[
            styles.tile,
            { minHeight: tileHeight, backgroundColor: tile.backgroundColor },
          ]}
        >
          <Image
            accessible={false}
            source={IMAGE_ASSETS[tile.imageKey]}
            style={[styles.artwork, { top: artworkTop }]}
            contentFit="cover"
          />
          <Text style={styles.title}>{tile.title}</Text>
        </HapticPressable>
      ))}
    </View>
  );
}

const ARTWORK_SIZE = 64;

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    overflow: 'hidden',
    padding: spacing.sm,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  title: {
    maxWidth: '75%',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  artwork: {
    position: 'absolute',
    right: -19,
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: radius.xs,
    transform: [{ rotate: '25deg' }],
  },
});
