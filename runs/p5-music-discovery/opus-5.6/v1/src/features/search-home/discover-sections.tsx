import { StyleSheet, View } from 'react-native';
import { BrowseAllCard } from '@/features/search-home/browse-all-card';
import { DiscoverArtworkCard } from '@/features/search-home/discover-artwork-card';
import { HomeSection } from '@/features/search-home/home-section';
import { SearchEntryBar } from '@/features/search-home/search-entry-bar';
import { StartBrowsingCard } from '@/features/search-home/start-browsing-card';
import { spacing } from '@/theme';
import type { DiscoverPayload } from '@/types/music';

const GRID_COLUMN_GAP = 15;

export interface DiscoverSectionsProps {
  discover: DiscoverPayload;
}

export function DiscoverSections({ discover }: DiscoverSectionsProps) {
  return (
    <View style={styles.sections}>
      <SearchEntryBar placeholder={discover.searchPlaceholder} />

      <HomeSection heading="Start browsing">
        <View style={[styles.grid, styles.startBrowsingGrid]}>
          {discover.startBrowsing.map((tile) => (
            <View key={tile.id} style={styles.gridCell}>
              <StartBrowsingCard tile={tile} />
            </View>
          ))}
        </View>
      </HomeSection>

      <HomeSection heading="Discover something new">
        <View style={styles.discoverRow}>
          {discover.discoverSomethingNew.map((card) => (
            <DiscoverArtworkCard key={card.id} card={card} />
          ))}
        </View>
      </HomeSection>

      <HomeSection heading="Browse all">
        <View style={[styles.grid, styles.browseAllGrid]}>
          {discover.browseAll.map((tile) => (
            <View key={tile.id} style={styles.gridCell}>
              <BrowseAllCard tile={tile} />
            </View>
          ))}
        </View>
      </HomeSection>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    paddingTop: spacing.sm,
    gap: 28,
  },
  // Half-width cells carry half the gap on each side; the grid cancels the outer halves.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -GRID_COLUMN_GAP / 2,
  },
  gridCell: {
    width: '50%',
    paddingHorizontal: GRID_COLUMN_GAP / 2,
  },
  startBrowsingGrid: {
    rowGap: 14,
  },
  browseAllGrid: {
    rowGap: 15,
  },
  discoverRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
});
