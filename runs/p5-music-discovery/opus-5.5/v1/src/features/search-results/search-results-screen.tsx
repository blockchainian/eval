import { useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { EventRow } from '@/components/music/event-row';
import { StatusView } from '@/components/ui/status-view';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { showActionMenu } from '@/lib/action-menu';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { playImpactHaptic, playSelectionHaptic } from '@/lib/haptics';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

const SEARCH_DEBOUNCE_MS = 250;

export interface SearchResultsScreenProps {
  initialQuery: string;
}

function hasAnyResult(data: SearchResponse): boolean {
  return (
    data.topArtist !== null ||
    data.upcomingEvent !== null ||
    data.featuring !== null ||
    data.results.length > 0
  );
}

function leaveSearch(): void {
  if (router.canDismiss()) {
    router.dismissTo('/search');
    return;
  }

  router.replace('/search');
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const clearance = useTabBarClearance();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const debouncedQuery = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);

  const discover = useQuery({ queryKey: queryKeys.discover, queryFn: fetchDiscover });
  const search = useQuery({
    queryKey: queryKeys.search(debouncedQuery, filter),
    queryFn: () => searchCatalog(debouncedQuery, filter),
    placeholderData: keepPreviousData,
  });
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();

  const data = search.data;

  const toggleSave = (itemId: string, isSaved: boolean) => {
    playImpactHaptic();
    saveItem.mutate({ itemId, saved: !isSaved });
  };

  const openItemMenu = (item: SearchResultItem) => {
    showActionMenu(item.title, [
      {
        label: item.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => toggleSave(item.id, item.isSaved),
      },
      {
        label: 'Go to Artist',
        onSelect: () =>
          router.push({
            pathname: '/search/artist/[slug]',
            params: { slug: item.artistSlug },
          }),
      },
    ]);
  };

  const selectFilter = (next: SearchFilterKey) => {
    playSelectionHaptic();
    setFilter((current) => (current === next ? 'all' : next));
  };

  let listHeader: ReactElement | undefined;
  let emptyState: ReactElement | undefined;

  if (!data) {
    emptyState = search.isError ? (
      <StatusView
        kind="message"
        title="Something went wrong"
        message={search.error.message}
        onRetry={() => void search.refetch()}
      />
    ) : (
      <StatusView kind="loading" label="Loading results" />
    );
  } else if (search.isError && !search.isFetching) {
    emptyState = (
      <StatusView
        kind="message"
        title="Something went wrong"
        message={search.error.message}
        onRetry={() => void search.refetch()}
      />
    );
  } else if (data.query.length === 0) {
    emptyState = (
      <StatusView
        kind="message"
        title="Play what you love"
        message="Search for artists, songs, playlists, and more."
      />
    );
  } else if (!hasAnyResult(data)) {
    emptyState = (
      <StatusView
        kind="message"
        title={`No results found for “${data.query}”`}
        message="Check the spelling, or try a different filter or keyword."
      />
    );
  } else {
    listHeader = (
      <View>
        {data.topArtist ? (
          <TopArtistRow
            artist={data.topArtist}
            onOpen={(artist) =>
              router.push({
                pathname: '/search/artist/[slug]',
                params: { slug: artist.slug },
              })
            }
            onToggleFollow={(artist) => {
              playImpactHaptic();
              followArtist.mutate({ slug: artist.slug, following: !artist.isFollowing });
            }}
          />
        ) : null}
        {data.upcomingEvent ? (
          <EventRow
            event={data.upcomingEvent}
            onToggleSave={(event) => toggleSave(event.id, event.isSaved)}
          />
        ) : null}
        {data.featuring ? <FeaturingCarousel section={data.featuring} /> : null}
      </View>
    );
  }

  const showsResults = emptyState === undefined && data !== undefined;

  return (
    <View style={styles.container}>
      <SearchHeader
        query={query}
        placeholder={discover.data?.searchPlaceholder ?? ''}
        autoFocus={initialQuery.trim().length === 0}
        filters={data?.filters ?? []}
        activeFilter={filter}
        onChangeQuery={setQuery}
        onSelectFilter={selectFilter}
        onCancel={leaveSearch}
      />
      <FlatList
        testID="search-results-list"
        data={showsResults ? data.results : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SearchResultRow
            item={item}
            onToggleSave={(target) => toggleSave(target.id, target.isSaved)}
            onOpenMenu={openItemMenu}
          />
        )}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={emptyState}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: 8, paddingBottom: clearance }}
        style={search.isPlaceholderData ? styles.stale : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  stale: {
    opacity: 0.6,
  },
});
