import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { StatusMessage } from '@/components/ui/status-message';
import { SearchFilterChips } from '@/features/search-results/components/search-filter-chips';
import { SearchInputBar } from '@/features/search-results/components/search-input-bar';
import { SearchResultRow } from '@/features/search-results/components/search-result-row';
import { SearchResultsHeader } from '@/features/search-results/components/search-results-header';
import { useDebouncedText } from '@/hooks/use-debounced-text';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

const TYPING_PAUSE_MS = 200;

function hasMatches(search: SearchResponse): boolean {
  return Boolean(
    search.topArtist || search.upcomingEvent || search.featuring || search.results.length > 0,
  );
}

export interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const tabBarInset = useTabBarInset();
  const [searchText, setSearchText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  // Clearing applies at once; typing waits for a pause.
  const typedQuery = searchText.trim();
  const debouncedQuery = useDebouncedText(typedQuery, TYPING_PAUSE_MS);
  const query = typedQuery === '' ? '' : debouncedQuery;

  const {
    data: search,
    error,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey: queryKeys.search(query, activeFilter),
    queryFn: () => searchCatalog(query, activeFilter),
    placeholderData: keepPreviousData,
  });

  function renderResults() {
    if (error) {
      return (
        <StatusMessage
          title="Couldn't load results"
          description="Check your connection and try again."
          onRetry={() => void refetch()}
        />
      );
    }

    if (typedQuery === '') {
      return (
        <StatusMessage
          title="Play what you love"
          description="Search for artists, songs, playlists and more."
        />
      );
    }

    // An empty previous answer says nothing about the query still loading.
    const isAwaitingAnswer = isPlaceholderData || query !== typedQuery;
    if (!search || (isAwaitingAnswer && !hasMatches(search))) {
      return <ActivityIndicator accessibilityLabel="Loading results" style={styles.spinner} />;
    }

    if (!hasMatches(search)) {
      return (
        <StatusMessage
          title={`No results found for "${search.query}"`}
          description="Check the spelling, or try another search or filter."
        />
      );
    }

    return (
      <FlatList
        data={search.results}
        keyExtractor={(result) => result.id}
        renderItem={({ item: result }) => <SearchResultRow result={result} />}
        ListHeaderComponent={<SearchResultsHeader search={search} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        indicatorStyle="white"
        contentContainerStyle={{
          paddingTop: spacing.sm,
          paddingBottom: tabBarInset + spacing.lg,
        }}
        scrollIndicatorInsets={{ bottom: tabBarInset }}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.searchControls}>
        <SearchInputBar
          searchText={searchText}
          autoFocus={initialQuery === ''}
          onChangeSearchText={setSearchText}
        />
        <SearchFilterChips
          filters={search?.filters ?? []}
          activeFilter={activeFilter}
          onChangeFilter={setActiveFilter}
        />
      </View>

      <View style={styles.results}>{renderResults()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchControls: {
    backgroundColor: colors.header,
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  results: {
    flex: 1,
  },
  spinner: {
    marginTop: 96,
  },
});
