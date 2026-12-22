import { FlatList } from 'react-native';
import { EventRow } from '@/components/catalog/event-row';
import { FeaturingCarousel } from '@/features/search-results/components/featuring-carousel';
import { SearchResultRow } from '@/features/search-results/components/search-result-row';
import { TopArtistRow } from '@/features/search-results/components/top-artist-row';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { spacing } from '@/theme';
import type { SearchResponse } from '@/types/music';

export interface SearchResultsListProps {
  search: SearchResponse;
}

export function SearchResultsList({ search }: SearchResultsListProps) {
  const tabBarHeight = useTabBarHeight();

  return (
    <FlatList
      data={search.results}
      keyExtractor={(result) => result.id}
      renderItem={({ item: result }) => <SearchResultRow result={result} />}
      ListHeaderComponent={
        <>
          {search.topArtist && <TopArtistRow artist={search.topArtist} />}
          {search.upcomingEvent && <EventRow event={search.upcomingEvent} />}
          {search.featuring && (
            <FeaturingCarousel featuring={search.featuring} />
          )}
        </>
      }
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: spacing.sm,
        paddingBottom: tabBarHeight + spacing.xxl,
      }}
    />
  );
}
