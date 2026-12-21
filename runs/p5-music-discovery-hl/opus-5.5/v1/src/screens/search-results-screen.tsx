import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EventRow } from '@/components/music/event-row';
import { StatusView } from '@/components/ui/status-view';
import { FeaturingShelf } from '@/features/search-results/featuring-shelf';
import { ResultRow } from '@/features/search-results/result-row';
import { SearchFieldHeader } from '@/features/search-results/search-field-header';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing } from '@/theme';
import type {
  SearchFilterKey,
  SearchResponse,
  SearchResultItem,
} from '@/types/music';

const SEARCH_DEBOUNCE_MS = 250;

function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

function isEmptyResponse(data: SearchResponse): boolean {
  return (
    !data.topArtist &&
    !data.upcomingEvent &&
    !data.featuring &&
    data.results.length === 0
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

export function SearchResultsScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof params.q === 'string' ? params.q : '';
  const [text, setText] = useState(initialQuery);
  const [syncedQuery, setSyncedQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');

  if (initialQuery !== syncedQuery) {
    setSyncedQuery(initialQuery);
    setText(initialQuery);
  }
  const query = useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS);
  const bottomInset = useTabBarInset();
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();

  const discover = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });
  const search = useQuery({
    queryKey: queryKeys.search(query, filter),
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });

  function toggleSave(itemId: string, isSaved: boolean) {
    saveItem.mutate({ itemId, saved: !isSaved });
  }

  function openResultMenu(item: SearchResultItem) {
    showActionMenu(item.title, [
      {
        label: item.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => toggleSave(item.id, item.isSaved),
      },
      { label: 'Go to Artist', onSelect: () => openArtist(item.artistSlug) },
    ]);
  }

  function renderBody() {
    if (text.trim().length === 0) {
      return (
        <StatusView
          kind="message"
          title="Play what you love"
          message="Search for artists, songs, podcasts, and more."
        />
      );
    }

    if (search.isError) {
      return (
        <StatusView
          kind="message"
          title="Something went wrong"
          message="We couldn't load results. Please try again."
          onRetry={() => void search.refetch()}
        />
      );
    }

    const data = search.data;
    if (!data || !data.query) {
      return <StatusView kind="loading" label="Loading results" />;
    }

    if (isEmptyResponse(data)) {
      return (
        <StatusView
          kind="message"
          title={`Couldn't find "${data.query}"`}
          message="Try searching again using a different spelling or keyword."
        />
      );
    }

    const { topArtist, upcomingEvent, featuring } = data;

    return (
      <FlatList
        testID="search-results-list"
        data={data.results}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.list,
          { paddingBottom: bottomInset + spacing.xxl },
        ]}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View
            style={[styles.header, data.results.length > 0 && styles.headerSpacing]}
          >
            {topArtist ? (
              <TopArtistRow
                artist={topArtist}
                onOpen={() => openArtist(topArtist.slug)}
                onToggleFollow={() =>
                  followArtist.mutate({
                    slug: topArtist.slug,
                    following: !topArtist.isFollowing,
                  })
                }
              />
            ) : null}
            {upcomingEvent ? (
              <EventRow
                event={upcomingEvent}
                onToggleSave={() =>
                  toggleSave(upcomingEvent.id, upcomingEvent.isSaved)
                }
              />
            ) : null}
            {featuring ? (
              <FeaturingShelf
                section={featuring}
                onOpen={(item) => openArtist(item.artistSlug)}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <ResultRow
            item={item}
            onToggleSave={() => toggleSave(item.id, item.isSaved)}
            onOpenMenu={() => openResultMenu(item)}
          />
        )}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <SearchFieldHeader
        query={text}
        placeholder={discover.data?.searchPlaceholder ?? ''}
        autoFocus={initialQuery.trim().length === 0}
        filters={search.data?.filters ?? []}
        activeFilter={filter}
        onChangeQuery={setText}
        onCancel={() => router.dismissTo('/search')}
        onSelectFilter={setFilter}
      />
      <View style={styles.body}>{renderBody()}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.headerSurface,
  },
  body: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  header: {
    gap: spacing.lg,
  },
  headerSpacing: {
    marginBottom: spacing.xl,
  },
  separator: {
    height: spacing.lg,
  },
});
