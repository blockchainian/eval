import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type TextInputInstance } from 'react-native';
import { EventRow } from '@/components/music/event-row';
import { ScreenState } from '@/components/ui/screen-state';
import { FeaturingSection } from '@/features/search-results/featuring-section';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { SearchResultsHeader } from '@/features/search-results/search-results-header';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useSearchResults } from '@/features/search-results/use-search-results';
import { useBottomContentInset } from '@/hooks/use-bottom-content-inset';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useToggleSaved } from '@/hooks/use-toggle-saved';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery: string;
}

function openArtist(slug: string): void {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

function hasAnyResult(data: SearchResponse): boolean {
  return (
    data.topArtist !== null ||
    data.upcomingEvent !== null ||
    data.featuring !== null ||
    data.results.length > 0
  );
}

export function SearchResultsScreen({ initialQuery }: SearchResultsScreenProps) {
  const inputRef = useRef<TextInputInstance>(null);
  const bottomInset = useBottomContentInset();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');

  const { data, isPending, isError, refetch, debouncedQuery } = useSearchResults(query, filter);
  const { data: discover } = useQuery({ queryKey: queryKeys.discover, queryFn: fetchDiscover });
  const followArtist = useFollowArtist();
  const toggleSaved = useToggleSaved();

  function clearQuery() {
    setQuery('');
    inputRef.current?.focus();
  }

  function selectFilter(next: SearchFilterKey) {
    setFilter((current) => (current === next ? 'all' : next));
  }

  function openItemMenu(item: SearchResultItem) {
    showActionMenu({
      title: item.title,
      options: [
        {
          label: item.isSaved ? 'Remove from Library' : 'Save to Library',
          onSelect: () => toggleSaved.mutate({ itemId: item.id, saved: !item.isSaved }),
        },
        { label: 'Go to Artist', onSelect: () => openArtist(item.artistSlug) },
      ],
    });
  }

  function renderBody() {
    if (isError) {
      return (
        <ScreenState
          kind="message"
          testID="search-error"
          title="Something went wrong"
          message="We couldn't load search results. Please try again."
          actionLabel="Try again"
          onAction={() => void refetch()}
        />
      );
    }

    if (isPending || !data) {
      return <ScreenState kind="loading" accessibilityLabel="Loading results" />;
    }

    if (debouncedQuery.length === 0) {
      return (
        <ScreenState
          kind="message"
          testID="search-idle"
          title="Play what you love"
          message="Search for artists, songs, albums, playlists and profiles."
        />
      );
    }

    if (!hasAnyResult(data)) {
      return (
        <ScreenState
          kind="message"
          testID="search-no-results"
          title={`No results found for "${data.query}"`}
          message="Check the spelling, or try a different search or filter."
        />
      );
    }

    const { topArtist, upcomingEvent } = data;

    const listHeader = (
      <View>
        {topArtist ? (
          <TopArtistRow
            artist={topArtist}
            onPress={() => openArtist(topArtist.slug)}
            onToggleFollow={() =>
              followArtist.mutate({ slug: topArtist.slug, following: !topArtist.isFollowing })
            }
          />
        ) : null}
        {upcomingEvent ? (
          <EventRow
            event={upcomingEvent}
            onToggleSaved={() =>
              toggleSaved.mutate({ itemId: upcomingEvent.id, saved: !upcomingEvent.isSaved })
            }
          />
        ) : null}
        {data.featuring ? <FeaturingSection section={data.featuring} /> : null}
      </View>
    );

    return (
      <FlatList
        testID="search-results-list"
        data={data.results}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        renderItem={({ item }) => (
          <SearchResultRow
            item={item}
            onToggleSaved={() => toggleSaved.mutate({ itemId: item.id, saved: !item.isSaved })}
            onOpenMenu={() => openItemMenu(item)}
          />
        )}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
      />
    );
  }

  return (
    <View style={styles.container}>
      <SearchResultsHeader
        inputRef={inputRef}
        query={query}
        placeholder={discover?.searchPlaceholder ?? ''}
        autoFocus={initialQuery.trim().length === 0}
        filters={data?.filters ?? []}
        activeFilter={filter}
        onChangeQuery={setQuery}
        onClear={clearQuery}
        onCancel={() => router.dismissTo('/search')}
        onSelectFilter={selectFilter}
      />
      <View style={styles.body}>{renderBody()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  body: {
    flex: 1,
  },
  listContent: {
    paddingTop: spacing.sm,
  },
});
