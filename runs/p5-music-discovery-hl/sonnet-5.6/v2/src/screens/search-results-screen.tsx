import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CatalogResultRow } from '@/features/search-results/catalog-result-row';
import { FeaturingList } from '@/features/search-results/featuring-list';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchMessage } from '@/features/search-results/search-message';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { UpcomingEventRow } from '@/features/search-results/upcoming-event-row';
import { useSearchResults } from '@/features/search-results/use-search-results';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

export function SearchResultsScreen() {
  const { q: routeQuery = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(routeQuery);
  const [appliedRouteQuery, setAppliedRouteQuery] = useState(routeQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const tabBarHeight = useTabBarHeight();

  // A new route param replaces whatever was typed while the screen stayed mounted.
  if (routeQuery !== appliedRouteQuery) {
    setAppliedRouteQuery(routeQuery);
    setQuery(routeQuery);
    setActiveFilter('all');
  }

  const searchedQuery = query.trim();
  const search = useSearchResults(searchedQuery, activeFilter);
  const response = search.data;
  const visibleResponse = searchedQuery.length > 0 ? response : undefined;

  const hasNoMatches =
    !search.isPlaceholderData &&
    visibleResponse !== undefined &&
    visibleResponse.topArtist === null &&
    visibleResponse.upcomingEvent === null &&
    visibleResponse.featuring === null &&
    visibleResponse.results.length === 0;

  function cancelSearch() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  function renderStatusMessage() {
    if (search.isError && !response) {
      return (
        <SearchMessage
          title="Something went wrong"
          detail={search.error.message}
          onRetry={() => search.refetch()}
        />
      );
    }
    if (searchedQuery.length === 0) {
      return (
        <SearchMessage
          title="Play what you love"
          detail="Search for artists, songs, playlists and more."
        />
      );
    }
    if (hasNoMatches) {
      return (
        <SearchMessage
          title={`No results for "${searchedQuery}"`}
          detail="Check the spelling or try another search."
        />
      );
    }
    return undefined;
  }

  return (
    <View style={styles.screen}>
      <SearchHeader
        query={query}
        shouldAutoFocus={routeQuery === ''}
        filters={response?.filters ?? []}
        activeFilter={activeFilter}
        onChangeQuery={setQuery}
        onSelectFilter={setActiveFilter}
        onCancel={cancelSearch}
      />

      <FlatList
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight }]}
        data={visibleResponse?.results ?? []}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(result) => result.id}
        renderItem={({ item: result }) => <CatalogResultRow result={result} />}
        ListHeaderComponent={
          <View style={styles.highlights}>
            {visibleResponse?.topArtist && <TopArtistRow artist={visibleResponse.topArtist} />}
            {visibleResponse?.upcomingEvent && (
              <UpcomingEventRow event={visibleResponse.upcomingEvent} />
            )}
            {visibleResponse?.featuring && <FeaturingList section={visibleResponse.featuring} />}
          </View>
        }
        ListFooterComponent={renderStatusMessage()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  highlights: {
    gap: spacing.lg,
  },
});
