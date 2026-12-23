import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { TiltedArtwork } from '@/features/search-home/tilted-artwork';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const COLUMN_GAP = 15;

interface BrowseCategoryGridProps {
  tiles: BrowseCategoryTile[];
  onSelectQuery: (query: string) => void;
}

export function BrowseCategoryGrid({
  tiles,
  onSelectQuery,
}: BrowseCategoryGridProps) {
  const { width: windowWidth } = useWindowDimensions();
  const tileWidth = (windowWidth - spacing.lg * 2 - COLUMN_GAP) / 2;

  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <PressableFeedback
          key={tile.id}
          accessibilityLabel={tile.title}
          haptic="selection"
          onPress={() => {
            onSelectQuery(tile.query);
          }}
          style={[
            styles.tile,
            { width: tileWidth, backgroundColor: tile.backgroundColor },
          ]}
        >
          <TiltedArtwork imageKey={tile.imageKey} />

          <Text style={styles.title}>{tile.title}</Text>
        </PressableFeedback>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: COLUMN_GAP,
    rowGap: 14,
  },
  tile: {
    minHeight: 66,
    overflow: 'hidden',
    paddingVertical: 10,
    paddingLeft: spacing.md,
    // Keeps the title clear of the tilted artwork.
    paddingRight: 62,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
