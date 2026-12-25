import { FlatList, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { EventRow } from '@/components/music/event-row';
import { useTabBarClearance } from '@/components/navigation/tab-bar-metrics';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useSaveItem } from '@/hooks/use-save-item';
import { showActionMenu } from '@/lib/action-menu';
import { spacing } from '@/theme';
import type { SearchResponse, SearchResultItem } from '@/types/music';

export interface SearchResultsListProps {
  search: SearchResponse;
}

function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

export function SearchResultsList({ search }: SearchResultsListProps) {
  const tabBarClearance = useTabBarClearance();
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();
  const { topArtist, upcomingEvent, featuring, results } = search;

  function toggleSave({ id, isSaved }: { id: string; isSaved: boolean }) {
    saveItem({ itemId: id, isSaved: !isSaved });
  }

  function openResultMenu(result: SearchResultItem) {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => toggleSave(result),
      },
      {
        label: 'Go to Artist',
        onSelect: () => openArtist(result.artistSlug),
      },
    ]);
  }

  return (
    <FlatList
      testID="search-results-list"
      data={results}
      keyExtractor={(result) => result.id}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarClearance },
      ]}
      ListHeaderComponent={
        <View>
          {topArtist ? (
            <TopArtistRow
              artist={topArtist}
              onOpenArtist={() => openArtist(topArtist.slug)}
              onToggleFollow={() =>
                followArtist({
                  slug: topArtist.slug,
                  isFollowing: !topArtist.isFollowing,
                })
              }
            />
          ) : null}

          {upcomingEvent ? (
            <EventRow
              event={upcomingEvent}
              onToggleSave={() => toggleSave(upcomingEvent)}
            />
          ) : null}

          {featuring ? <FeaturingCarousel featuring={featuring} /> : null}
        </View>
      }
      renderItem={({ item: result }) => (
        <SearchResultRow
          result={result}
          onOpenMenu={() => openResultMenu(result)}
          onToggleSave={() => toggleSave(result)}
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
