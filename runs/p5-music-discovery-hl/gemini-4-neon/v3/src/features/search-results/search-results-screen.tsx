import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import {
  SearchErrorState,
  SearchLoadingState,
  SearchPromptState,
} from '@/features/search-results/search-state-view';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { UpcomingEventRow } from '@/features/search-results/upcoming-event-row';
import {
  useToggleFollowArtistMutation,
  useToggleSavedItemMutation,
} from '@/hooks/use-music-mutations';
import { searchCatalog } from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';
import type {
  SearchFilterKey,
  SearchFilterOption,
  SearchResultItem,
} from '@/types/music';

export function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  const [syncedParamQuery, setSyncedParamQuery] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilters, setCachedFilters] = useState<SearchFilterOption[]>([]);

  if (initialQuery !== syncedParamQuery) {
    setSyncedParamQuery(initialQuery);
    setQuery(initialQuery);
  }

  const trimmedQuery = query.trim();

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.search(trimmedQuery, activeFilter),
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
    enabled: trimmedQuery.length > 0,
  });

  if (
    data?.filters &&
    data.filters.length > 0 &&
    data.filters !== cachedFilters
  ) {
    setCachedFilters(data.filters);
  }

  const followMutation = useToggleFollowArtistMutation();
  const saveMutation = useToggleSavedItemMutation();

  function handleCancel() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  function handleOpenArtist(slug: string) {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug },
    });
  }

  function handleToggleFollow(slug: string) {
    followMutation.mutate({ slug });
  }

  function handleToggleSave(itemId: string) {
    saveMutation.mutate({ itemId });
  }

  const visibleFilters =
    data?.filters && data.filters.length > 0 ? data.filters : cachedFilters;

  const results = data?.results ?? [];
  const hasAnyResultContent =
    Boolean(data?.topArtist) ||
    Boolean(data?.upcomingEvent) ||
    Boolean(data?.featuring && data.featuring.items.length > 0) ||
    results.length > 0;

  const isInitialLoading =
    trimmedQuery.length > 0 && (isLoading || (isFetching && !data));

  function renderResultItem({ item }: { item: SearchResultItem }) {
    const isItemSavePending =
      saveMutation.isPending && saveMutation.variables?.itemId === item.id;

    return (
      <SearchResultRow
        item={item}
        onPressItem={handleOpenArtist}
        onToggleSave={handleToggleSave}
        isSavePending={isItemSavePending}
      />
    );
  }

  const listHeader = (
    <View>
      {data?.topArtist ? (
        <TopArtistRow
          artist={data.topArtist}
          onPressArtist={handleOpenArtist}
          onToggleFollow={handleToggleFollow}
          isFollowPending={
            followMutation.isPending &&
            followMutation.variables?.slug === data.topArtist.slug
          }
        />
      ) : null}

      {data?.upcomingEvent ? (
        <UpcomingEventRow
          event={data.upcomingEvent}
          onToggleSave={handleToggleSave}
          isSavePending={
            saveMutation.isPending &&
            saveMutation.variables?.itemId === data.upcomingEvent.id
          }
        />
      ) : null}

      {data?.featuring && data.featuring.items.length > 0 ? (
        <FeaturingCarousel
          section={data.featuring}
          onPressCard={handleOpenArtist}
        />
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      <SearchHeader
        query={query}
        onChangeQuery={setQuery}
        onClearQuery={() => setQuery('')}
        onCancel={handleCancel}
        shouldAutoFocus={initialQuery.length === 0}
        filters={visibleFilters}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
      />

      {trimmedQuery.length === 0 ? (
        <SearchPromptState message="Search for songs, artists, albums, or playlists" />
      ) : isInitialLoading ? (
        <SearchLoadingState />
      ) : isError ? (
        <SearchErrorState onRetry={() => void refetch()} />
      ) : !hasAnyResultContent ? (
        <SearchPromptState
          message={`No results found for "${trimmedQuery}"`}
        />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderResultItem}
          ListHeaderComponent={listHeader}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingBottom: 110,
  },
});
