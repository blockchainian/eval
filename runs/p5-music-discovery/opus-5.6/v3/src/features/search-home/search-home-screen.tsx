import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusMessage } from '@/components/ui/status-message';
import { BrowseAllGrid } from '@/features/search-home/browse-all-grid';
import { BrowseCategoryGrid } from '@/features/search-home/browse-category-grid';
import { DiscoverCardRow } from '@/features/search-home/discover-card-row';
import { SearchEntryBar } from '@/features/search-home/search-entry-bar';
import { SearchHomeSection } from '@/features/search-home/search-home-section';
import { SearchHomeTopBar } from '@/features/search-home/search-home-top-bar';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';

function openEmptySearch() {
  router.push('/search/results');
}

function openSearchResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

export function SearchHomeScreen() {
  const tabBarHeight = useTabBarHeight();
  const {
    data: discoverFeed,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SearchHomeTopBar viewer={discoverFeed?.viewer} />

        {discoverFeed ? (
          <View style={styles.feed}>
            <SearchEntryBar
              placeholder={discoverFeed.searchPlaceholder}
              onPress={openEmptySearch}
            />

            <SearchHomeSection heading="Start browsing">
              <BrowseCategoryGrid
                tiles={discoverFeed.startBrowsing}
                onSelectQuery={openSearchResults}
              />
            </SearchHomeSection>

            <SearchHomeSection heading="Discover something new">
              <DiscoverCardRow
                cards={discoverFeed.discoverSomethingNew}
                onSelectQuery={openSearchResults}
              />
            </SearchHomeSection>

            <SearchHomeSection heading="Browse all">
              <BrowseAllGrid
                tiles={discoverFeed.browseAll}
                onSelectQuery={openSearchResults}
              />
            </SearchHomeSection>
          </View>
        ) : isPending ? (
          <ActivityIndicator
            accessibilityLabel="Loading"
            color={colors.textPrimary}
            style={styles.loadingIndicator}
          />
        ) : (
          <StatusMessage
            title="Unable to load search home"
            onRetry={() => {
              void refetch();
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  feed: {
    gap: spacing.xxl,
  },
  loadingIndicator: {
    paddingVertical: 64,
  },
});
