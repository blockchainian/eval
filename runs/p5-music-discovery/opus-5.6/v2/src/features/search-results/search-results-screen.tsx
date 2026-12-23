import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SearchHeader } from '@/features/search-results/components/search-header';
import { SearchResultsList } from '@/features/search-results/components/search-results-list';
import { SearchStatusMessage } from '@/features/search-results/components/search-status-message';
import { LoadError } from '@/components/ui/load-error';
import { useDebouncedQuery } from '@/hooks/use-debounced-query';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/query-keys';
import { colors } from '@/theme';
import type {
  SearchFilterKey,
  SearchFilterOption,
  SearchResponse,
} from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const [typedQuery, setTypedQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const query = useDebouncedQuery(typedQuery);

  // The API returns the filter options even for an empty query, so the chips
  // stay available while results load or fail.
  const { data: filters = [], refetch: refetchFilters } = useQuery({
    queryKey: queryKeys.searchFilters,
    queryFn: async () => (await searchCatalog('')).filters,
    staleTime: Infinity,
  });

  const {
    data: search,
    isError,
    isPlaceholderData,
    refetch: refetchSearch,
  } = useQuery({
    queryKey: queryKeys.search(query, activeFilter),
    queryFn: () => searchCatalog(query, activeFilter),
    enabled: query !== '',
    placeholderData: keepPreviousData,
  });

  function toggleFilter(filter: SearchFilterOption['key']) {
    void Haptics.selectionAsync();
    setActiveFilter(activeFilter === filter ? 'all' : filter);
  }

  function retrySearch() {
    void refetchFilters();
    void refetchSearch();
  }

  function renderBody() {
    if (query === '') {
      return (
        <SearchStatusMessage message="Find songs, artists, albums, playlists and profiles" />
      );
    }

    if (search && hasMatches(search)) {
      return <SearchResultsList search={search} />;
    }

    if (search && !isPlaceholderData) {
      return (
        <SearchStatusMessage message={`No results for “${search.query}”`} />
      );
    }

    if (isError) {
      return (
        <LoadError
          message="Unable to load search results"
          onRetry={retrySearch}
        />
      );
    }

    return <SearchStatusMessage isLoading message="Searching" />;
  }

  return (
    <View style={styles.screen}>
      <SearchHeader
        typedQuery={typedQuery}
        shouldAutoFocus={initialQuery.trim() === ''}
        filters={filters}
        activeFilter={activeFilter}
        onChangeQuery={setTypedQuery}
        onToggleFilter={toggleFilter}
        onCancel={() => router.dismissTo('/search')}
      />

      <View style={styles.body}>{renderBody()}</View>
    </View>
  );
}

function hasMatches(search: SearchResponse): boolean {
  return (
    search.topArtist !== null ||
    search.upcomingEvent !== null ||
    search.featuring !== null ||
    search.results.length > 0
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  body: {
    flex: 1,
  },
});
