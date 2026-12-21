import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenState } from '@/components/ui/screen-state';
import { BrowseTile } from '@/features/search-home/browse-tile';
import { DiscoverCard } from '@/features/search-home/discover-card';
import { SearchHomeHeader } from '@/features/search-home/search-home-header';
import { useBottomContentInset } from '@/hooks/use-bottom-content-inset';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, layout, spacing, typography } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard as DiscoverCardData } from '@/types/music';

type HomeSection =
  | { key: string; title: string; kind: 'tiles'; tiles: BrowseCategoryTile[]; tileHeight: number }
  | { key: string; title: string; kind: 'cards'; cards: DiscoverCardData[] };

const START_BROWSING_TILE_HEIGHT = 64;
const BROWSE_ALL_TILE_HEIGHT = 112;

function chunkPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += 2) {
    rows.push(items.slice(index, index + 2));
  }
  return rows;
}

function openResults(query?: string): void {
  if (query === undefined) {
    router.push('/search/results');
    return;
  }

  router.push({ pathname: '/search/results', params: { q: query } });
}

function showCameraSheet(): void {
  Alert.alert('Search with your camera', 'Point your camera at a cover or poster to find music.', [
    { text: 'OK', style: 'cancel' },
  ]);
}

export default function SearchHomeScreen() {
  const bottomInset = useBottomContentInset();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  if (isPending || isError || !data) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        {isPending ? (
          <ScreenState kind="loading" accessibilityLabel="Loading search" />
        ) : (
          <ScreenState
            kind="message"
            testID="discover-error"
            title="Couldn't load Search"
            message="Check your connection and try again."
            actionLabel="Try again"
            onAction={() => void refetch()}
          />
        )}
      </SafeAreaView>
    );
  }

  const sections: HomeSection[] = [
    {
      key: 'start-browsing',
      title: 'Start browsing',
      kind: 'tiles',
      tiles: data.startBrowsing,
      tileHeight: START_BROWSING_TILE_HEIGHT,
    },
    {
      key: 'discover',
      title: 'Discover something new',
      kind: 'cards',
      cards: data.discoverSomethingNew,
    },
    {
      key: 'browse-all',
      title: 'Browse all',
      kind: 'tiles',
      tiles: data.browseAll,
      tileHeight: BROWSE_ALL_TILE_HEIGHT,
    },
  ];

  function renderSection({ item }: { item: HomeSection }) {
    return (
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {item.title}
        </Text>
        {item.kind === 'tiles' ? (
          <View style={styles.grid}>
            {chunkPairs(item.tiles).map((row) => (
              <View key={row.map((tile) => tile.id).join('-')} style={styles.gridRow}>
                {row.map((tile) => (
                  <BrowseTile
                    key={tile.id}
                    tile={tile}
                    height={item.tileHeight}
                    onPress={(pressed) => openResults(pressed.query)}
                  />
                ))}
                {row.length === 1 ? <View style={styles.gridSpacer} /> : null}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.gridRow}>
            {item.cards.map((card) => (
              <DiscoverCard
                key={card.id}
                card={card}
                onPress={(pressed) => openResults(pressed.query)}
              />
            ))}
          </View>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        testID="search-home-list"
        data={sections}
        keyExtractor={(section) => section.key}
        renderItem={renderSection}
        ListHeaderComponent={
          <SearchHomeHeader
            viewer={data.viewer}
            searchPlaceholder={data.searchPlaceholder}
            onPressSearch={() => openResults()}
            onPressCamera={showCameraSheet}
          />
        }
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
  },
  section: {
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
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
});
