import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BrowseCategoryTile } from '@/types/music';

const COLUMN_COUNT = 2;

export interface TwoColumnGridProps {
  categories: BrowseCategoryTile[];
  renderCategory: (category: BrowseCategoryTile) => ReactElement;
}

export function TwoColumnGrid({
  categories,
  renderCategory,
}: TwoColumnGridProps) {
  const categoryRows: BrowseCategoryTile[][] = [];
  for (let start = 0; start < categories.length; start += COLUMN_COUNT) {
    categoryRows.push(categories.slice(start, start + COLUMN_COUNT));
  }

  return (
    <View style={styles.grid}>
      {categoryRows.map((rowCategories) => (
        <View key={rowCategories[0].id} style={styles.row}>
          {rowCategories.map((category) => (
            <View key={category.id} style={styles.cell}>
              {renderCategory(category)}
            </View>
          ))}

          {/* Keeps a lone last card at single-column width. */}
          {rowCategories.length < COLUMN_COUNT ? (
            <View style={styles.cell} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 15,
  },
  cell: {
    flex: 1,
  },
});
