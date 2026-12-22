import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { EventRow } from '@/components/music/event-row';
import { LoadErrorMessage } from '@/components/ui/load-error-message';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { FeaturingPlaylists } from '@/features/search/featuring-playlists';
import { SearchHeader } from '@/features/search/search-header';
import { SearchResultRow } from '@/features/search/search-result-row';
import { TopArtistRow } from '@/features/search/top-artist-row';
import { useDebouncedText } from '@/hooks/use-debounced-text';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

const SEARCH_DEBOUNCE_MS = 200;

interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const [searchText, setSearchText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const submittedQuery = useDebouncedText(searchText.trim(), SEARCH_DEBOUNCE_MS);

  const {
    data: search,
    error,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey: queryKeys.search(submittedQuery, activeFilter),
    queryFn: () => searchCatalog(submittedQuery, activeFilter),
    placeholderData: keepPreviousData,
  });

  return (
    <View style={styles.screen}>
      <SearchHeader
        searchText={searchText}
        onChangeSearchText={setSearchText}
        shouldFocusInput={initialQuery.trim() === ''}
        filters={search?.filters ?? []}
        activeFilter={activeFilter}
        onChangeFilter={setActiveFilter}
        onCancel={() => router.dismissTo('/search')}
      />

      {search ? (
        <SearchResultList search={search} isAwaitingNewSearch={isPlaceholderData} />
      ) : error ? (
        <LoadErrorMessage error={error} onRetry={() => void refetch()} />
      ) : (
        <LoadingIndicator />
      )}
    </View>
  );
}

interface SearchResultListProps {
  search: SearchResponse;
  /** True while the previous search stays visible until the new one arrives. */
  isAwaitingNewSearch: boolean;
}

function SearchResultList({ search, isAwaitingNewSearch }: SearchResultListProps) {
  const tabBarClearance = useTabBarClearance();
  const { topArtist, upcomingEvent, featuring, results } = search;
  const hasHeaderContent = topArtist !== null || upcomingEvent !== null || featuring !== null;

  if (!hasHeaderContent && results.length === 0) {
    if (isAwaitingNewSearch) {
      return <LoadingIndicator />;
    }

    if (search.query === '') {
      return (
        <StatusMessage
          title="Find what you love"
          description="Search for songs, artists, albums, playlists and profiles."
        />
      );
    }

    return (
      <StatusMessage
        title={`No results found for "${search.query}"`}
        description="Check the spelling, or try a different search or filter."
      />
    );
  }

  return (
    <FlatList
      data={results}
      keyExtractor={(result) => result.id}
      renderItem={({ item: result }) => <SearchResultRow result={result} />}
      ItemSeparatorComponent={ResultSeparator}
      ListHeaderComponent={
        hasHeaderContent ? (
          <View style={styles.listHeader}>
            {topArtist && <TopArtistRow artist={topArtist} />}
            {upcomingEvent && <EventRow event={upcomingEvent} />}
            {featuring && <FeaturingPlaylists featuring={featuring} />}
          </View>
        ) : undefined
      }
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.listContent, { paddingBottom: tabBarClearance }]}
    />
  );
}

function ResultSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingTop: spacing.lg,
  },
  listHeader: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  separator: {
    height: spacing.lg,
  },
});
