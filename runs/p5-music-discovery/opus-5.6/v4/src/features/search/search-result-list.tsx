import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { EventRow } from '@/components/library/event-row';
import { StatusMessage } from '@/components/ui/status-message';
import { CatalogItemRow } from '@/features/search/catalog-item-row';
import { TopArtistRow } from '@/features/search/top-artist-row';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { FeaturingPlaylistItem, FeaturingSection, SearchResponse } from '@/types/music';

const FEATURING_COVER_SIZE = 340 / 3;

export interface SearchResultListProps {
  search: SearchResponse;
}

export function SearchResultList({ search }: SearchResultListProps) {
  const tabBarHeight = useTabBarHeight();
  const hasHighlights = Boolean(search.topArtist || search.upcomingEvent || search.featuring);

  if (!hasHighlights && search.results.length === 0) {
    return (
      <StatusMessage
        title={`No results found for “${search.query}”`}
        description="Check the spelling, or try another search or filter."
      />
    );
  }

  return (
    <FlatList
      data={search.results}
      keyExtractor={(catalogItem) => catalogItem.id}
      renderItem={({ item: catalogItem }) => <CatalogItemRow catalogItem={catalogItem} />}
      ListHeaderComponent={hasHighlights ? <SearchHighlights search={search} /> : undefined}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.listContent,
        { paddingBottom: tabBarHeight + spacing.lg },
      ]}
      scrollIndicatorInsets={{ bottom: tabBarHeight }}
    />
  );
}

function SearchHighlights({ search }: SearchResultListProps) {
  return (
    <View style={styles.highlights}>
      {search.topArtist ? <TopArtistRow artist={search.topArtist} /> : null}

      {search.upcomingEvent ? (
        <View style={styles.eventRow}>
          <EventRow event={search.upcomingEvent} />
        </View>
      ) : null}

      {search.featuring ? <FeaturingCarousel featuring={search.featuring} /> : null}
    </View>
  );
}

function FeaturingCarousel({ featuring }: { featuring: FeaturingSection }) {
  return (
    <View style={styles.featuring}>
      <Text accessibilityRole="header" style={styles.featuringHeading}>
        {featuring.heading}
      </Text>

      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(playlist) => playlist.id}
        renderItem={({ item: playlist }) => <FeaturingCard playlist={playlist} />}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.featuringContent}
      />
    </View>
  );
}

function FeaturingCard({ playlist }: { playlist: FeaturingPlaylistItem }) {
  return (
    <View
      accessible
      accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
      style={styles.featuringCard}
    >
      <Image
        source={IMAGE_ASSETS[playlist.imageKey]}
        style={styles.featuringCover}
        contentFit="cover"
      />
      <Text numberOfLines={2} style={styles.featuringTitle}>
        {playlist.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  highlights: {
    gap: spacing.lg,
  },
  eventRow: {
    paddingHorizontal: spacing.lg,
  },
  featuring: {
    gap: spacing.md,
    marginVertical: spacing.xs,
  },
  featuringHeading: {
    ...typography.sectionTitle,
    lineHeight: 24,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  featuringContent: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  featuringCard: {
    width: FEATURING_COVER_SIZE,
    gap: spacing.sm,
  },
  featuringCover: {
    width: FEATURING_COVER_SIZE,
    height: FEATURING_COVER_SIZE,
  },
  featuringTitle: {
    ...typography.captionStrong,
    lineHeight: 18,
    color: colors.textPrimary,
  },
});
