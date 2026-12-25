import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { BrowseTile, type BrowseTileSize } from '@/features/discover/browse-tile';
import { spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const COLUMN_COUNT = 2;
const GRID_GAP = spacing.lg;

export interface BrowseGridProps {
  tiles: BrowseCategoryTile[];
  tileSize: BrowseTileSize;
  onSelectQuery: (query: string) => void;
}

export function BrowseGrid({ tiles, tileSize, onSelectQuery }: BrowseGridProps) {
  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = windowWidth - 2 * spacing.lg;
  const tileWidth = (gridWidth - GRID_GAP * (COLUMN_COUNT - 1)) / COLUMN_COUNT;

  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <BrowseTile
          key={tile.id}
          tile={tile}
          size={tileSize}
          width={tileWidth}
          onPress={() => onSelectQuery(tile.query)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
    paddingHorizontal: spacing.lg,
  },
});
