import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FeaturingShelf } from '@/features/search-results/featuring-shelf';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { UpcomingEventRow } from '@/features/search-results/upcoming-event-row';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing, typography } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

export interface SearchResultsScreenProps {
  routeQuery: string;
}

export function SearchResultsScreen({ routeQuery }: SearchResultsScreenProps) {
  const tabBarHeight = useTabBarHeight();
  const [searchForm, setSearchForm] = useState(() =>
    buildSearchForm(routeQuery),
  );

  // A new deep link can change the query while this screen stays mounted.
  if (searchForm.routeQuery !== routeQuery) {
    setSearchForm(buildSearchForm(routeQuery));
  }

  const { searchText, searchFilter } = searchForm;
  const searchQuery = searchText.trim();
  const {
    data: search,
    isError,
    isPlaceholderData,
  } = useQuery({
    queryKey: queryKeys.search(searchQuery, searchFilter),
    queryFn: () => searchCatalog(searchQuery, searchFilter),
    placeholderData: keepPreviousData,
  });

  const hasSearchMatches =
    search !== undefined &&
    (search.topArtist !== null ||
      search.upcomingEvent !== null ||
      search.featuring !== null ||
      search.results.length > 0);

  return (
    <View style={styles.screen}>
      <SearchHeader
        searchText={searchText}
        searchFilter={searchFilter}
        filterOptions={search?.filters ?? []}
        shouldAutoFocus={routeQuery === ''}
        onChangeSearchText={(nextSearchText) => {
          setSearchForm({ ...searchForm, searchText: nextSearchText });
        }}
        onChangeSearchFilter={(nextSearchFilter) => {
          setSearchForm({ ...searchForm, searchFilter: nextSearchFilter });
        }}
      />

      {searchQuery === '' ? null : isError ? (
        <Text accessibilityRole="alert" style={styles.statusText}>
          Unable to load search results.
        </Text>
      ) : hasSearchMatches ? (
        <FlatList
          data={search.results}
          keyExtractor={(result) => result.id}
          renderItem={({ item }) => <SearchResultRow result={item} />}
          ListHeaderComponent={
            <>
              {search.topArtist ? (
                <TopArtistRow artist={search.topArtist} />
              ) : null}
              {search.upcomingEvent ? (
                <UpcomingEventRow event={search.upcomingEvent} />
              ) : null}
              {search.featuring ? (
                <FeaturingShelf featuring={search.featuring} />
              ) : null}
            </>
          }
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: tabBarHeight },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      ) : search && !isPlaceholderData ? (
        <Text style={styles.statusText}>No results found.</Text>
      ) : (
        <ActivityIndicator
          accessibilityLabel="Loading search results"
          color={colors.accent}
          style={styles.spinner}
        />
      )}
    </View>
  );
}

function buildSearchForm(routeQuery: string) {
  return {
    routeQuery,
    searchText: routeQuery,
    searchFilter: 'all' as SearchFilterKey,
  };
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingTop: 15,
  },
  statusText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    padding: spacing.xxl,
  },
  spinner: {
    padding: spacing.xxl,
  },
});
