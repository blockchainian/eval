import { StyleSheet, View } from 'react-native';
import { EventRow } from '@/components/catalog/event-row';
import { FeaturingCarousel } from '@/features/search-results/components/featuring-carousel';
import { TopArtistRow } from '@/features/search-results/components/top-artist-row';
import type { SearchResponse } from '@/types/music';

export function SearchResultsHeader({ search }: { search: SearchResponse }) {
  return (
    <View>
      {search.topArtist ? <TopArtistRow artist={search.topArtist} /> : null}
      {search.upcomingEvent ? <EventRow event={search.upcomingEvent} /> : null}
      {search.featuring ? (
        <View style={styles.featuring}>
          <FeaturingCarousel featuring={search.featuring} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  featuring: {
    paddingTop: 12,
    paddingBottom: 11,
  },
});
