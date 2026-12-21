import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SectionTitle } from '@/components/ui/section-title';
import { StatusView } from '@/components/ui/status-view';
import { BrowseTile } from '@/features/search-home/browse-tile';
import { DiscoverCard } from '@/features/search-home/discover-card';
import { SearchBarLink } from '@/features/search-home/search-bar-link';
import { SearchHomeHeader } from '@/features/search-home/search-home-header';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

function openResults(query?: string) {
  router.push({
    pathname: '/search/results',
    params: query ? { q: query } : {},
  });
}

function chunkPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += 2) {
    rows.push(items.slice(index, index + 2));
  }

  return rows;
}

function TileGrid({
  tiles,
  size,
}: {
  tiles: BrowseCategoryTile[];
  size: 'compact' | 'large';
}) {
  return (
    <View style={styles.grid}>
      {chunkPairs(tiles).map((row) => (
        <View key={row.map((tile) => tile.id).join('-')} style={styles.gridRow}>
          {row.map((tile) => (
            <BrowseTile
              key={tile.id}
              tile={tile}
              size={size}
              onPress={(selected) => openResults(selected.query)}
            />
          ))}
          {row.length === 1 ? <View style={styles.gridSpacer} /> : null}
        </View>
      ))}
    </View>
  );
}

export function SearchHomeScreen() {
  const bottomInset = useTabBarInset();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {isPending ? (
        <StatusView kind="loading" label="Loading search" />
      ) : isError ? (
        <StatusView
          kind="message"
          title="Couldn't load Search"
          message="Check your connection and try again."
          onRetry={() => void refetch()}
        />
      ) : (
        <ScrollView
          testID="search-home-scroll"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + spacing.xxl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <SearchHomeHeader viewer={data.viewer} />
          <SearchBarLink
            placeholder={data.searchPlaceholder}
            onPress={() => openResults()}
          />

          <SectionTitle style={styles.sectionTitle}>Start browsing</SectionTitle>
          <TileGrid tiles={data.startBrowsing} size="compact" />

          <SectionTitle style={styles.sectionTitle}>
            Discover something new
          </SectionTitle>
          <View style={styles.discoverRow}>
            {data.discoverSomethingNew.map((card) => (
              <DiscoverCard
                key={card.id}
                card={card}
                onPress={(selected) => openResults(selected.query)}
              />
            ))}
          </View>

          <SectionTitle style={styles.sectionTitle}>Browse all</SectionTitle>
          <TileGrid tiles={data.browseAll} size="large" />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.browseTitle,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  grid: {
    gap: spacing.lg,
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  gridSpacer: {
    flex: 1,
  },
  discoverRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
});
