import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { EventRow } from '@/components/music/event-row';
import {
  EmptyStatus,
  ErrorStatus,
  LoadingStatus,
} from '@/components/ui/load-status';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useDebouncedText } from '@/hooks/use-debounced-text';
import { searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

const SEARCH_DEBOUNCE_MS = 200;

export interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const [queryText, setQueryText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const submittedQuery = useDebouncedText(queryText.trim(), SEARCH_DEBOUNCE_MS);

  // The blank search supplies filter chips that survive a failed live search.
  const blankSearch = useQuery({
    queryKey: queryKeys.search('', 'all'),
    queryFn: () => searchCatalog(''),
  });
  const liveSearch = useQuery({
    queryKey: queryKeys.search(submittedQuery, activeFilter),
    queryFn: () => searchCatalog(submittedQuery, activeFilter),
    placeholderData: keepPreviousData,
  });

  const retrySearch = () => {
    void blankSearch.refetch();
    void liveSearch.refetch();
  };

  return (
    <View style={styles.screen}>
      <SearchHeader
        queryText={queryText}
        shouldAutoFocus={initialQuery === ''}
        filters={blankSearch.data?.filters ?? []}
        activeFilter={activeFilter}
        onChangeQueryText={setQueryText}
        onChangeFilter={setActiveFilter}
      />

      {liveSearch.data ? (
        <SearchResultList search={liveSearch.data} />
      ) : liveSearch.isError ? (
        <ErrorStatus
          title="Couldn't load search results"
          onRetry={retrySearch}
        />
      ) : (
        <LoadingStatus />
      )}
    </View>
  );
}

function SearchResultList({ search }: { search: SearchResponse }) {
  const tabBarHeight = useBottomTabBarHeight();
  const hasHighlights = Boolean(
    search.topArtist || search.upcomingEvent || search.featuring,
  );

  return (
    <FlatList
      data={search.results}
      keyExtractor={(result) => result.id}
      renderItem={({ item: result }) => <SearchResultRow result={result} />}
      ListHeaderComponent={
        hasHighlights ? <SearchHighlights search={search} /> : undefined
      }
      ListEmptyComponent={
        hasHighlights ? undefined : <NoSearchResults query={search.query} />
      }
      contentContainerStyle={[
        styles.resultList,
        { paddingBottom: tabBarHeight + spacing.lg },
      ]}
      scrollIndicatorInsets={{ bottom: tabBarHeight }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}

function SearchHighlights({ search }: { search: SearchResponse }) {
  return (
    <View style={styles.highlights}>
      {search.topArtist && <TopArtistRow artist={search.topArtist} />}

      {search.upcomingEvent && (
        <View style={styles.eventRow}>
          <EventRow event={search.upcomingEvent} />
        </View>
      )}

      {search.featuring && <FeaturingCarousel featuring={search.featuring} />}
    </View>
  );
}

function NoSearchResults({ query }: { query: string }) {
  if (query === '') {
    return (
      <EmptyStatus
        title="Search for something to play"
        message="Find songs, artists, albums, playlists and profiles."
      />
    );
  }

  return (
    <EmptyStatus
      title={`No results found for "${query}"`}
      message="Check the spelling, or try different keywords or filters."
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  resultList: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  highlights: {
    gap: spacing.lg,
  },
  eventRow: {
    paddingHorizontal: spacing.lg,
  },
});
