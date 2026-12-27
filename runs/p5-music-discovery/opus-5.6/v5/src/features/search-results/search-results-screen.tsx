import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  View,
} from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { StatusMessage } from '@/components/ui/status-message';
import { SearchHeader } from '@/features/search-results/search-header';
import {
  CatalogResultRow,
  TopResults,
} from '@/features/search-results/search-result-rows';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

const SEARCH_DEBOUNCE_MS = 200;

export function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialSearchText = q ?? '';

  // A new deep link starts a new search instead of keeping the typed text.
  return (
    <SearchSession
      key={initialSearchText}
      initialSearchText={initialSearchText}
    />
  );
}

function SearchSession({ initialSearchText }: { initialSearchText: string }) {
  const tabBarInset = useTabBarInset();
  const [searchText, setSearchText] = useState(initialSearchText);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  const searchQuery = searchText.trim();
  const debouncedSearchQuery = useDebouncedSearchQuery(searchQuery);

  const {
    data: search,
    isPlaceholderData,
    refetch,
    isError,
  } = useQuery({
    queryKey: queryKeys.search(debouncedSearchQuery, activeFilter),
    queryFn: () => searchCatalog(debouncedSearchQuery, activeFilter),
    placeholderData: keepPreviousData,
  });

  const isSearchPending =
    isPlaceholderData || searchQuery !== debouncedSearchQuery;
  const hasMatches = search !== undefined && hasSearchMatches(search);

  return (
    <View style={styles.screen}>
      <SearchHeader
        searchText={searchText}
        shouldAutoFocus={initialSearchText.trim() === ''}
        filters={search?.filters ?? []}
        activeFilter={activeFilter}
        onChangeSearchText={setSearchText}
        onChangeFilter={setActiveFilter}
      />

      <FlatList
        testID="search-results-list"
        data={searchQuery === '' ? [] : search?.results}
        keyExtractor={(result) => result.id}
        renderItem={({ item: result }) => <CatalogResultRow result={result} />}
        ItemSeparatorComponent={RowSeparator}
        ListHeaderComponent={
          searchQuery !== '' && search && hasMatches ? (
            <TopResults search={search} />
          ) : undefined
        }
        ListFooterComponent={
          <SearchStatus
            searchQuery={searchQuery}
            hasMatches={hasMatches}
            isSearchPending={isSearchPending || (!search && !isError)}
            hasSearchFailed={isError && !search}
            onRetry={() => void refetch()}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollIndicatorInsets={{ bottom: tabBarInset }}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: tabBarInset + spacing.lg },
        ]}
      />
    </View>
  );
}

interface SearchStatusProps {
  searchQuery: string;
  hasMatches: boolean;
  isSearchPending: boolean;
  hasSearchFailed: boolean;
  onRetry: () => void;
}

/** Explains the list whenever it has no matches to show. */
function SearchStatus({
  searchQuery,
  hasMatches,
  isSearchPending,
  hasSearchFailed,
  onRetry,
}: SearchStatusProps) {
  if (searchQuery === '') {
    return (
      <StatusMessage
        title="Play what you love"
        description="Search for artists, songs, playlists and more."
      />
    );
  }

  if (hasMatches) {
    return null;
  }

  if (isSearchPending) {
    return (
      <ActivityIndicator
        accessibilityLabel="Searching"
        color={colors.accent}
        style={styles.loading}
      />
    );
  }

  if (hasSearchFailed) {
    return (
      <StatusMessage
        title="Unable to load search results"
        description="Check your connection and try again."
        onRetry={onRetry}
      />
    );
  }

  return (
    <StatusMessage
      title={`No results found for “${searchQuery}”`}
      description="Check the spelling, or try fewer or different keywords."
    />
  );
}

function RowSeparator() {
  return <View style={styles.rowSeparator} />;
}

function hasSearchMatches(search: SearchResponse): boolean {
  return (
    search.topArtist !== null ||
    search.upcomingEvent !== null ||
    search.featuring !== null ||
    search.results.length > 0
  );
}

function useDebouncedSearchQuery(searchQuery: string): string {
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);

  useEffect(() => {
    const debounceTimer = setTimeout(
      () => setDebouncedSearchQuery(searchQuery),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(debounceTimer);
  }, [searchQuery]);

  return debouncedSearchQuery;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingTop: spacing.lg,
  },
  rowSeparator: {
    height: spacing.lg,
  },
  loading: {
    paddingVertical: 64,
  },
});
