import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StatusMessage } from '@/components/ui/status-message';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultsList } from '@/features/search-results/search-results-list';
import { useDebouncedQuery } from '@/features/search-results/use-debounced-query';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';
import type {
  SearchFilterKey,
  SearchFilterOption,
  SearchResponse,
} from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery: string;
}

function hasMatches(search: SearchResponse) {
  return (
    search.topArtist !== null ||
    search.upcomingEvent !== null ||
    search.featuring !== null ||
    search.results.length > 0
  );
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const [typedQuery, setTypedQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [filters, setFilters] = useState<SearchFilterOption[]>([]);
  const requestedQuery = useDebouncedQuery(typedQuery);

  const discoverQuery = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });
  const searchQuery = useQuery({
    queryKey: queryKeys.search(requestedQuery, activeFilter),
    queryFn: () => searchCatalog(requestedQuery, activeFilter),
    placeholderData: keepPreviousData,
  });

  // Keep the filter chips on screen when a later request fails.
  if (searchQuery.data && searchQuery.data.filters !== filters) {
    setFilters(searchQuery.data.filters);
  }

  function renderBody() {
    if (requestedQuery === '') {
      return (
        <StatusMessage
          title="Find your next favorite"
          description="Search for songs, artists, albums, playlists or profiles."
        />
      );
    }

    if (searchQuery.data && hasMatches(searchQuery.data)) {
      return <SearchResultsList search={searchQuery.data} />;
    }

    if (searchQuery.isPending || searchQuery.isPlaceholderData) {
      return (
        <ActivityIndicator
          accessibilityLabel="Loading search results"
          color={colors.textPrimary}
          style={styles.loading}
        />
      );
    }

    if (searchQuery.isError) {
      return (
        <StatusMessage
          title="Something went wrong"
          description="We couldn’t load your search results."
          onRetry={() => void searchQuery.refetch()}
        />
      );
    }

    return (
      <StatusMessage
        title={`No results found for “${requestedQuery}”`}
        description="Check the spelling, or try another search or filter."
      />
    );
  }

  return (
    <View style={styles.screen}>
      <SearchHeader
        typedQuery={typedQuery}
        placeholder={discoverQuery.data?.searchPlaceholder}
        shouldAutoFocus={initialQuery === ''}
        filters={filters}
        activeFilter={activeFilter}
        onChangeQuery={setTypedQuery}
        onCancel={() => router.dismissTo('/search')}
        onSelectFilter={setActiveFilter}
      />
      {renderBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    paddingTop: 64,
  },
});
