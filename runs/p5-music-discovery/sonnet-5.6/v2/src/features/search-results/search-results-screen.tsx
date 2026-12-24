import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { PillButton } from '@/components/ui/pill-button';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { UpcomingEventRow } from '@/features/search-results/upcoming-event-row';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { showActionMenu } from '@/lib/ui/show-action-menu';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchFilterOption, SearchResultItem } from '@/types/music';

export function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const routeQuery = typeof q === 'string' ? q : '';
  const [query, setQuery] = useState(routeQuery);
  const [previousRouteQuery, setPreviousRouteQuery] = useState(routeQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [filters, setFilters] = useState<SearchFilterOption[]>([]);

  // A new q param starts a fresh search.
  if (routeQuery !== previousRouteQuery) {
    setPreviousRouteQuery(routeQuery);
    setQuery(routeQuery);
    setActiveFilter('all');
  }

  const trimmedQuery = query.trim();
  const search = useQuery({
    queryKey: queryKeys.search(trimmedQuery, activeFilter),
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
    placeholderData: keepPreviousData,
  });
  const discover = useQuery({ queryKey: queryKeys.discover, queryFn: fetchDiscover });
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();
  const tabBarHeight = useTabBarHeight();

  // Keep the chips on screen when a later request fails.
  if (search.data && search.data.filters !== filters) {
    setFilters(search.data.filters);
  }

  const topArtist = search.data?.topArtist;
  const upcomingEvent = search.data?.upcomingEvent;
  const featuring = search.data?.featuring;
  const results = search.data?.results ?? [];
  const hasMatches = Boolean(topArtist || upcomingEvent || featuring || results.length > 0);

  function openArtist(slug: string) {
    router.push({ pathname: '/search/artist/[slug]', params: { slug } });
  }

  function toggleSave(item: { id: string; isSaved: boolean }) {
    saveItem.mutate({ itemId: item.id, saved: !item.isSaved });
  }

  function openResultMenu(result: SearchResultItem) {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => toggleSave(result),
      },
      { label: 'Go to Artist', onSelect: () => openArtist(result.artistSlug) },
    ]);
  }

  function renderStatus() {
    if (search.isError) {
      return (
        <View style={styles.status}>
          <Text accessibilityRole="alert" style={styles.statusText}>
            Unable to load search results.
          </Text>
          <PillButton label="Try again" onPress={() => search.refetch()} />
        </View>
      );
    }

    if (!search.data || (search.isPlaceholderData && !hasMatches)) {
      return (
        <View style={styles.status}>
          <ActivityIndicator accessibilityLabel="Loading results" color={colors.accent} />
        </View>
      );
    }

    if (!hasMatches && trimmedQuery !== '') {
      return (
        <View style={styles.status}>
          <Text style={styles.statusText}>No results found for &ldquo;{trimmedQuery}&rdquo;</Text>
        </View>
      );
    }

    return null;
  }

  return (
    <View style={styles.screen}>
      <SearchHeader
        query={query}
        placeholder={discover.data?.searchPlaceholder}
        filters={filters}
        activeFilter={activeFilter}
        onChangeQuery={setQuery}
        onChangeFilter={setActiveFilter}
        onCancel={() => router.dismissTo('/search')}
      />

      <FlatList
        data={results}
        keyExtractor={(result) => result.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight }]}
        ListHeaderComponent={
          <>
            {renderStatus()}
            {topArtist ? (
              <TopArtistRow
                artist={topArtist}
                onOpenArtist={() => openArtist(topArtist.slug)}
                onToggleFollow={() => {
                  followArtist.mutate({
                    slug: topArtist.slug,
                    following: !topArtist.isFollowing,
                  });
                }}
              />
            ) : null}
            {upcomingEvent ? (
              <UpcomingEventRow event={upcomingEvent} onToggleSave={() => toggleSave(upcomingEvent)} />
            ) : null}
            {featuring ? <FeaturingCarousel section={featuring} /> : null}
          </>
        }
        renderItem={({ item: result }) => (
          <SearchResultRow
            result={result}
            onOpenMenu={() => openResultMenu(result)}
            onToggleSave={() => toggleSave(result)}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: 8,
  },
  status: {
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
});
