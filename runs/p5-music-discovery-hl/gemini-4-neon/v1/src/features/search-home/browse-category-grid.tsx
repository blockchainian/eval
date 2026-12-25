import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseCategoryGridProps {
  tiles: BrowseCategoryTile[];
  tileHeight: number;
  artworkSize: number;
  titleFontSize: number;
  onSelectTile: (tile: BrowseCategoryTile) => void;
}

function groupIntoPairs(tiles: BrowseCategoryTile[]): BrowseCategoryTile[][] {
  const rows: BrowseCategoryTile[][] = [];

  for (let index = 0; index < tiles.length; index += 2) {
    rows.push(tiles.slice(index, index + 2));
  }

  return rows;
}

export function BrowseCategoryGrid({
  tiles,
  tileHeight,
  artworkSize,
  titleFontSize,
  onSelectTile,
}: BrowseCategoryGridProps) {
  const rows = groupIntoPairs(tiles);

  return (
    <View style={styles.grid}>
      {rows.map((rowTiles, rowIndex) => (
        <View key={`row-${rowIndex}`} style={styles.row}>
          {rowTiles.map((tile) => (
            <Pressable
              key={tile.id}
              testID={`browse-tile-${tile.id}`}
              accessibilityRole="button"
              accessibilityLabel={tile.title}
              onPress={() => {
                onSelectTile(tile);
              }}
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: tile.backgroundColor,
                  minHeight: tileHeight,
                },
                pressed && styles.tilePressed,
              ]}
            >
              <Text
                style={[styles.tileTitle, { fontSize: titleFontSize }]}
                numberOfLines={2}
              >
                {tile.title}
              </Text>

              <Image
                source={IMAGE_ASSETS[tile.imageKey]}
                contentFit="cover"
                style={[
                  styles.artwork,
                  {
                    width: artworkSize,
                    height: artworkSize,
                  },
                ]}
              />
            </Pressable>
          ))}

          {rowTiles.length === 1 ? <View style={styles.emptySlot} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  tile: {
    flex: 1,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingTop: 10,
    paddingLeft: spacing.md,
    paddingBottom: spacing.sm,
  },
  tilePressed: {
    opacity: 0.84,
  },
  tileTitle: {
    color: colors.textPrimary,
    fontWeight: '700',
    maxWidth: '64%',
    zIndex: 1,
  },
  artwork: {
    position: 'absolute',
    right: -10,
    bottom: -6,
    borderRadius: radius.sm,
    transform: [{ rotate: '22deg' }],
  },
  emptySlot: {
    flex: 1,
  },
});
