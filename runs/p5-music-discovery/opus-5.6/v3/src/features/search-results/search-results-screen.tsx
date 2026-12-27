import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { ArtistEventRow } from '@/components/music/artist-event-row';
import {
  QueryErrorMessage,
  QueryLoadingIndicator,
} from '@/components/ui/query-status';
import { useTabBarHeight } from '@/components/ui/tab-bar-metrics';
import {
  FeaturingPlaylistCarousel,
  SearchResultRow,
  TopArtistRow,
} from '@/features/search-results/search-result-rows';
import { SearchControlsHeader } from '@/features/search-results/search-controls-header';
import { useCatalogSearch } from '@/lib/api/music-queries';
import { colors, spacing, typography } from '@/theme';
import type {
  SearchFilterKey,
  SearchResponse,
  SearchResultItem,
} from '@/types/music';

const SEARCH_DEBOUNCE_MS = 200;

export function SearchResultsScreen({ initialQuery }: { initialQuery: string }) {
  const tabBarHeight = useTabBarHeight();
  const resultListRef = useRef<FlatList<SearchResultItem>>(null);

  const [searchText, setSearchText] = useState(initialQuery);
  const [searchQuery, setSearchQuery] = useState(initialQuery.trim());
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const catalogSearch = useCatalogSearch(searchQuery, activeFilter);

  const typedQuery = searchText.trim();

  useEffect(() => {
    const debounceTimer = setTimeout(
      () => setSearchQuery(typedQuery),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(debounceTimer);
  }, [typedQuery]);

  function changeSearchText(nextSearchText: string) {
    setSearchText(nextSearchText);
    scrollToTop();

    // Clearing skips the debounce so old results disappear at once.
    if (nextSearchText.trim() === '') {
      setSearchQuery('');
    }
  }

  function changeFilter(nextFilter: SearchFilterKey) {
    setActiveFilter(nextFilter);
    scrollToTop();
  }

  function scrollToTop() {
    resultListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }

  // Placeholder data can still hold the previous query's results here.
  const catalog = searchQuery === '' ? undefined : catalogSearch.data;

  function renderListHeader() {
    if (typedQuery === '') {
      return (
        <SearchMessage
          title="Start searching"
          message="Find the artists, songs, albums and playlists you love."
        />
      );
    }

    if (catalog && hasCatalogMatches(catalog)) {
      return <CatalogHighlights catalog={catalog} />;
    }

    if (searchQuery !== '' && !catalog && catalogSearch.isError) {
      return (
        <QueryErrorMessage
          title="Search is unavailable right now."
          onRetry={() => void catalogSearch.refetch()}
        />
      );
    }

    if (!catalog || catalogSearch.isPlaceholderData) {
      return <QueryLoadingIndicator label="Loading search results" />;
    }

    return (
      <SearchMessage
        title={`No results found for “${catalog.query}”`}
        message="Check the spelling, or try another search or filter."
      />
    );
  }

  return (
    <View style={styles.screen}>
      <SearchControlsHeader
        searchText={searchText}
        shouldAutoFocus={initialQuery === ''}
        filters={catalogSearch.data?.filters ?? []}
        activeFilter={activeFilter}
        onChangeSearchText={changeSearchText}
        onChangeFilter={changeFilter}
      />

      <FlatList
        ref={resultListRef}
        data={catalog?.results ?? []}
        keyExtractor={(result) => result.id}
        renderItem={({ item }) => <SearchResultRow result={item} />}
        ListHeaderComponent={renderListHeader()}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollIndicatorInsets={{ bottom: tabBarHeight }}
        contentContainerStyle={{
          paddingTop: spacing.sm,
          paddingBottom: tabBarHeight + spacing.lg,
        }}
      />
    </View>
  );
}

function hasCatalogMatches(catalog: SearchResponse): boolean {
  return (
    catalog.topArtist !== null ||
    catalog.upcomingEvent !== null ||
    catalog.featuring !== null ||
    catalog.results.length > 0
  );
}

function CatalogHighlights({ catalog }: { catalog: SearchResponse }) {
  return (
    <>
      {catalog.topArtist && <TopArtistRow artist={catalog.topArtist} />}

      {catalog.upcomingEvent && <ArtistEventRow event={catalog.upcomingEvent} />}

      {catalog.featuring && (
        <FeaturingPlaylistCarousel featuring={catalog.featuring} />
      )}
    </>
  );
}

interface SearchMessageProps {
  title: string;
  message: string;
}

function SearchMessage({ title, message }: SearchMessageProps) {
  return (
    <View style={styles.message}>
      <Text accessibilityRole="header" style={styles.messageTitle}>
        {title}
      </Text>

      <Text style={styles.messageBody}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  message: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
    paddingVertical: 64,
  },
  messageTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  messageBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
