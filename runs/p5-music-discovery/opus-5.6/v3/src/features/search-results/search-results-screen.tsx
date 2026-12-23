import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { StatusMessage } from '@/components/ui/status-message';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { SearchResultsHeader } from '@/features/search-results/search-results-header';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import {
  useCatalogSearch,
  useSearchFilterOptions,
} from '@/features/search-results/use-catalog-search';
import { useSearchQueryText } from '@/features/search-results/use-search-query-text';
import { EventRow } from '@/components/music/event-row';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({
  initialQuery,
}: SearchResultsScreenProps) {
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const { typedQuery, searchedQuery, setTypedQuery, clearQuery } =
    useSearchQueryText(initialQuery);
  const filterOptions = useSearchFilterOptions();
  const { visibleSearch, hasNoResults, hasFailed, retrySearch } =
    useCatalogSearch(searchedQuery, activeFilter);
  const tabBarHeight = useTabBarHeight();

  function renderSearchStatus() {
    if (visibleSearch) {
      return undefined;
    }

    if (searchedQuery.length === 0) {
      return (
        <StatusMessage
          title="Find something to play"
          description="Search for artists, songs, albums, playlists and profiles."
        />
      );
    }

    if (hasFailed) {
      return (
        <StatusMessage
          title="Unable to load search results"
          description="Check your connection and try again."
          onRetry={() => {
            void retrySearch();
          }}
        />
      );
    }

    if (hasNoResults) {
      return (
        <StatusMessage
          title={`No results found for "${searchedQuery}"`}
          description="Check the spelling, or try another search or filter."
        />
      );
    }

    return (
      <ActivityIndicator
        accessibilityLabel="Loading"
        color={colors.textPrimary}
        style={styles.loadingIndicator}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <SearchResultsHeader
        query={typedQuery}
        shouldFocusQuery={initialQuery.length === 0}
        filterOptions={filterOptions}
        activeFilter={activeFilter}
        onChangeQuery={setTypedQuery}
        onClearQuery={clearQuery}
        onChangeFilter={setActiveFilter}
      />

      <FlatList
        // A new result set starts from the top of the list.
        key={`${visibleSearch?.activeFilter}:${visibleSearch?.query}`}
        data={visibleSearch?.results ?? []}
        keyExtractor={(result) => result.id}
        renderItem={({ item: result }) => <SearchResultRow result={result} />}
        ListHeaderComponent={
          visibleSearch ? (
            <>
              {visibleSearch.topArtist ? (
                <TopArtistRow artist={visibleSearch.topArtist} />
              ) : null}

              {visibleSearch.upcomingEvent ? (
                <EventRow event={visibleSearch.upcomingEvent} />
              ) : null}

              {visibleSearch.featuring ? (
                <FeaturingCarousel featuring={visibleSearch.featuring} />
              ) : null}
            </>
          ) : undefined
        }
        ListEmptyComponent={renderSearchStatus()}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: spacing.sm,
          paddingBottom: tabBarHeight + spacing.xxl,
        }}
        scrollIndicatorInsets={{ bottom: tabBarHeight }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingIndicator: {
    paddingVertical: 64,
  },
});
