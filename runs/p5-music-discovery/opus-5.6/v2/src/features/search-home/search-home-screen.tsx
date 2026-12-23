import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadError } from '@/components/ui/load-error';
import { BrowseAllCard } from '@/features/search-home/components/browse-all-card';
import { DiscoverCard } from '@/features/search-home/components/discover-card';
import { SearchEntryBar } from '@/features/search-home/components/search-entry-bar';
import { SearchHomeTopBar } from '@/features/search-home/components/search-home-top-bar';
import { StartBrowsingCard } from '@/features/search-home/components/start-browsing-card';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/query-keys';
import { colors, spacing, typography } from '@/theme';
import type { DiscoverPayload } from '@/types/music';

const BROWSE_COLUMN_GAP = 15;
const DISCOVER_COLUMN_GAP = 16;

function openSearch(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

export function SearchHomeScreen() {
  const { top } = useSafeAreaInsets();
  const { data: discover, isPending, refetch } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  return (
    <View style={[styles.screen, { paddingTop: top }]}>
      {discover ? (
        <DiscoverFeed discover={discover} />
      ) : isPending ? (
        <ActivityIndicator
          accessibilityLabel="Loading"
          color={colors.textPrimary}
          style={styles.loading}
        />
      ) : (
        <LoadError message="Unable to load Search" onRetry={refetch} />
      )}
    </View>
  );
}

function DiscoverFeed({ discover }: { discover: DiscoverPayload }) {
  const tabBarHeight = useTabBarHeight();
  const { width: windowWidth } = useWindowDimensions();
  const contentWidth = windowWidth - spacing.lg * 2;
  const browseCardWidth = (contentWidth - BROWSE_COLUMN_GAP) / 2;
  const discoverCardWidth = (contentWidth - DISCOVER_COLUMN_GAP * 2) / 3;

  return (
    <FlatList
      data={discover.browseAll}
      keyExtractor={(tile) => tile.id}
      numColumns={2}
      columnWrapperStyle={styles.browseAllRow}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarHeight + spacing.xxl },
      ]}
      renderItem={({ item: tile }) => (
        <BrowseAllCard
          tile={tile}
          width={browseCardWidth}
          onPress={() => openSearch(tile.query)}
        />
      )}
      ListHeaderComponent={
        <>
          <SearchHomeTopBar viewer={discover.viewer} />

          <SearchEntryBar
            placeholder={discover.searchPlaceholder}
            onPress={() => router.push('/search/results')}
          />

          <SectionHeading title="Start browsing" />
          <View style={styles.startBrowsingGrid}>
            {discover.startBrowsing.map((tile) => (
              <StartBrowsingCard
                key={tile.id}
                tile={tile}
                width={browseCardWidth}
                onPress={() => openSearch(tile.query)}
              />
            ))}
          </View>

          <SectionHeading title="Discover something new" />
          <View style={styles.discoverRow}>
            {discover.discoverSomethingNew.map((card) => (
              <DiscoverCard
                key={card.id}
                card={card}
                width={discoverCardWidth}
                onPress={() => openSearch(card.query)}
              />
            ))}
          </View>

          <SectionHeading title="Browse all" />
        </>
      }
    />
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <Text accessibilityRole="header" style={styles.sectionHeading}>
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    marginTop: 96,
  },
  content: {
    paddingHorizontal: spacing.lg,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    marginTop: 28,
    marginBottom: 14,
    color: colors.textPrimary,
  },
  startBrowsingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: BROWSE_COLUMN_GAP,
    rowGap: 14,
  },
  discoverRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: DISCOVER_COLUMN_GAP,
  },
  browseAllRow: {
    gap: BROWSE_COLUMN_GAP,
    marginBottom: BROWSE_COLUMN_GAP,
  },
});
