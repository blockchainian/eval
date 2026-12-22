import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { EventRow } from '@/components/music/event-row';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { SearchResultsHeader } from '@/features/search-results/search-results-header';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useSearchInput } from '@/features/search-results/use-search-input';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { useSavedLibrary } from '@/hooks/use-saved-library';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { discoverQueryOptions, searchQueryOptions } from '@/lib/api/queries';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

function openArtistProfile(slug: string): void {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

function hasSearchMatches(search: SearchResponse): boolean {
  return (
    search.topArtist !== null ||
    search.upcomingEvent !== null ||
    search.featuring !== null ||
    search.results.length > 0
  );
}

export interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const tabBarInset = useTabBarInset();
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const { searchText, submittedQuery, changeSearchText } =
    useSearchInput(initialQuery);

  const discoverQuery = useQuery(discoverQueryOptions());
  const searchQuery = useQuery({
    ...searchQueryOptions(submittedQuery, activeFilter),
    placeholderData: keepPreviousData,
  });

  const toggleFollow = useArtistFollow();
  const toggleSaved = useSavedLibrary();

  const search = searchQuery.data;
  const matchingSearch =
    submittedQuery !== '' && search && hasSearchMatches(search) ? search : null;

  function renderStatus() {
    if (submittedQuery === '') {
      return (
        <StatusMessage
          heading="Find something to play"
          description="Search for artists, songs, albums, and playlists."
        />
      );
    }
    if (searchQuery.isLoadingError) {
      return (
        <StatusMessage
          heading="Unable to load search results."
          description="Check your connection and try again."
          onRetry={() => void searchQuery.refetch()}
        />
      );
    }
    // Placeholder data belongs to the previous query, so it cannot prove "no results".
    if (searchQuery.isPending || searchQuery.isPlaceholderData) {
      return <LoadingIndicator />;
    }
    return (
      <StatusMessage
        heading={`No results found for “${submittedQuery}”`}
        description="Check the spelling, or try a different search or filter."
      />
    );
  }

  return (
    <View style={styles.screen}>
      <SearchResultsHeader
        searchText={searchText}
        placeholder={discoverQuery.data?.searchPlaceholder}
        shouldAutoFocus={initialQuery === ''}
        onChangeSearchText={changeSearchText}
        filters={search?.filters ?? []}
        activeFilter={activeFilter}
        onChangeFilter={setActiveFilter}
        onCancel={() => router.dismissTo('/search')}
      />

      <FlatList
        data={matchingSearch?.results ?? []}
        keyExtractor={(result) => result.id}
        renderItem={({ item }) => (
          <SearchResultRow
            result={item}
            onOpenArtist={() => openArtistProfile(item.artistSlug)}
            onToggleSaved={() => toggleSaved(item)}
          />
        )}
        ListHeaderComponent={
          matchingSearch ? (
            <SearchHighlights
              search={matchingSearch}
              onToggleFollow={toggleFollow}
              onToggleSaved={toggleSaved}
            />
          ) : undefined
        }
        ListEmptyComponent={matchingSearch ? undefined : renderStatus()}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ bottom: tabBarInset }}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: tabBarInset + spacing.lg },
        ]}
      />
    </View>
  );
}

interface SearchHighlightsProps {
  search: SearchResponse;
  onToggleFollow: ReturnType<typeof useArtistFollow>;
  onToggleSaved: ReturnType<typeof useSavedLibrary>;
}

function SearchHighlights({
  search,
  onToggleFollow,
  onToggleSaved,
}: SearchHighlightsProps) {
  const { topArtist, upcomingEvent, featuring } = search;

  return (
    <>
      {topArtist ? (
        <TopArtistRow
          artist={topArtist}
          onOpenArtist={() => openArtistProfile(topArtist.slug)}
          onToggleFollow={() => onToggleFollow(topArtist)}
        />
      ) : null}

      {upcomingEvent ? (
        <EventRow
          event={upcomingEvent}
          onToggleSaved={() => onToggleSaved(upcomingEvent)}
        />
      ) : null}

      {featuring ? <FeaturingCarousel featuring={featuring} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingTop: spacing.sm,
  },
});
