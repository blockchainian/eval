import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { SearchFilterChips } from '@/features/search-results/search-filter-chips';
import { SearchInputBar } from '@/features/search-results/search-input-bar';
import { SearchResultsList } from '@/features/search-results/search-results-list';
import { useDebouncedText } from '@/hooks/use-debounced-text';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

const SEARCH_DEBOUNCE_MS = 200;

export interface SearchResultsScreenProps {
  initialQuery: string;
}

function hasMatches(search: SearchResponse): boolean {
  return (
    search.topArtist !== null ||
    search.upcomingEvent !== null ||
    search.featuring !== null ||
    search.results.length > 0
  );
}

export function SearchResultsScreen({
  initialQuery,
}: SearchResultsScreenProps) {
  const [searchText, setSearchText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  const typedQuery = searchText.trim();
  const debouncedQuery = useDebouncedText(typedQuery, SEARCH_DEBOUNCE_MS);
  // Clearing the field takes effect at once instead of after the debounce.
  const submittedQuery = typedQuery === '' ? '' : debouncedQuery;

  const { data: discover } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  // An empty query still loads, because the filter chips come from the API.
  const {
    data: search,
    isError,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey: queryKeys.search(submittedQuery, activeFilter),
    queryFn: () => searchCatalog(submittedQuery, activeFilter),
    placeholderData: keepPreviousData,
  });

  const isWaitingForMatches =
    isPlaceholderData || typedQuery !== submittedQuery;

  function toggleFilter(filter: SearchFilterKey) {
    setActiveFilter(filter === activeFilter ? 'all' : filter);
  }

  function renderSearchBody() {
    if (typedQuery === '') {
      return (
        <StatusMessage
          title="Find what you love"
          description="Search for artists, songs, albums and playlists."
        />
      );
    }

    if (search && hasMatches(search)) {
      return <SearchResultsList search={search} />;
    }

    if (isError && !isWaitingForMatches) {
      return (
        <StatusMessage
          title="Couldn’t load results"
          description="Check your connection and try again."
          onRetry={() => void refetch()}
        />
      );
    }

    if (!search || isWaitingForMatches) {
      return <LoadingIndicator />;
    }

    return (
      <StatusMessage
        title={`No results found for “${search.query}”`}
        description="Check the spelling, or try another search or filter."
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <SearchInputBar
          searchText={searchText}
          placeholder={discover?.searchPlaceholder}
          shouldAutoFocus={initialQuery === ''}
          onChangeSearchText={setSearchText}
          onCancel={() => router.dismissTo('/search')}
        />
        <SearchFilterChips
          filters={search?.filters ?? []}
          activeFilter={activeFilter}
          onPressFilter={toggleFilter}
        />
      </View>

      <View style={styles.body}>{renderSearchBody()}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    backgroundColor: colors.surface,
  },
  body: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
