import { FlatList, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { EventRow } from '@/components/catalog/event-row';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { spacing } from '@/theme';
import type { SearchResponse } from '@/types/music';

export interface SearchResultsListProps {
  search: SearchResponse;
}

function openArtist(artistSlug: string) {
  router.push({
    pathname: '/search/artist/[slug]',
    params: { slug: artistSlug },
  });
}

export function SearchResultsList({ search }: SearchResultsListProps) {
  const tabBarInset = useTabBarInset();
  const { topArtist, upcomingEvent, featuring, results } = search;

  return (
    <FlatList
      testID="search-results-list"
      data={results}
      keyExtractor={(result) => result.id}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset }]}
      ListHeaderComponent={
        <>
          {topArtist ? (
            <TopArtistRow
              artist={topArtist}
              onPress={() => openArtist(topArtist.slug)}
            />
          ) : null}
          {upcomingEvent ? <EventRow event={upcomingEvent} /> : null}
          {featuring ? <FeaturingCarousel featuring={featuring} /> : null}
        </>
      }
      renderItem={({ item: result }) => (
        <SearchResultRow
          result={result}
          onGoToArtist={() => openArtist(result.artistSlug)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.sm,
  },
});
