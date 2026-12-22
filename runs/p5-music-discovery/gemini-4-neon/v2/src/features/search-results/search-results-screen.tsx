import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventCalendarTile } from '@/components/ui/event-calendar-tile';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { ScreenFeedbackState } from '@/components/ui/screen-feedback-state';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import {
  useToggleFollowMutation,
  useToggleSavedItemMutation,
} from '@/hooks/use-music-mutations';
import { searchCatalog } from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/queries';
import { presentNativeActionMenu } from '@/lib/ui/action-sheet';
import { colors, layout, spacing, typography } from '@/theme';
import type {
  ArtistEventItem,
  FeaturingPlaylistItem,
  SearchFilterKey,
  SearchFilterOption,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

export function SearchResultsScreen() {
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const paramQuery = typeof q === 'string' ? q : '';

  const [queryText, setQueryText] = useState(paramQuery);
  const [lastParamQuery, setLastParamQuery] = useState(paramQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilters, setCachedFilters] = useState<SearchFilterOption[]>([]);
  const [autoFocusInput] = useState(() => paramQuery.trim().length === 0);

  if (paramQuery !== lastParamQuery) {
    setLastParamQuery(paramQuery);
    setQueryText(paramQuery);
  }

  const trimmedQuery = queryText.trim();

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.search(trimmedQuery, activeFilter),
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
    enabled: trimmedQuery.length > 0,
  });

  if (data?.filters && data.filters.length > 0 && data.filters !== cachedFilters) {
    setCachedFilters(data.filters);
  }

  const followMutation = useToggleFollowMutation();
  const saveMutation = useToggleSavedItemMutation();

  const handleCancel = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/search');
  };

  const handleToggleFilter = (filterKey: Exclude<SearchFilterKey, 'all'>) => {
    setActiveFilter((current) => (current === filterKey ? 'all' : filterKey));
  };

  const navigateToArtist = (slug: string) => {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug },
    });
  };

  const handleToggleFollow = (artist: TopArtistSummary) => {
    followMutation.mutate({
      slug: artist.slug,
      following: !artist.isFollowing,
    });
  };

  const handleToggleSaveEvent = (eventItem: ArtistEventItem) => {
    saveMutation.mutate({
      itemId: eventItem.id,
      saved: !eventItem.isSaved,
    });
  };

  const handleToggleSaveResult = (item: SearchResultItem) => {
    saveMutation.mutate({
      itemId: item.id,
      saved: !item.isSaved,
    });
  };

  const handleOverflowMenu = (item: SearchResultItem) => {
    presentNativeActionMenu(item.title, [
      {
        label: item.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => handleToggleSaveResult(item),
      },
      {
        label: 'Go to Artist',
        onPress: () => navigateToArtist(item.artistSlug),
      },
    ]);
  };

  const handlePressFeaturing = (item: FeaturingPlaylistItem) => {
    navigateToArtist(item.artistSlug);
  };

  const handlePressResult = (item: SearchResultItem) => {
    navigateToArtist(item.artistSlug);
  };

  const visibleFilters = data?.filters ?? cachedFilters;
  const results = data?.results ?? [];
  const hasAnyMatches = Boolean(
    data &&
      (data.topArtist ||
        data.upcomingEvent ||
        data.featuring ||
        data.results.length > 0),
  );

  const bottomContentPadding =
    layout.tabBarContentHeight + insets.bottom + spacing.xxl;

  const renderBody = () => {
    if (trimmedQuery.length === 0) {
      return (
        <ScreenFeedbackState
          testID="search-empty-prompt"
          title="Play what you love"
          message="Search for artists, songs, podcasts, and more."
        />
      );
    }

    if (isPending) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            testID="search-loading-indicator"
            color={colors.accent}
            size="large"
          />
        </View>
      );
    }

    if (isError) {
      return (
        <ScreenFeedbackState
          testID="search-error-state"
          title="Something went wrong"
          message="We couldn't reach the music catalog. Please try again."
          actionLabel="Try again"
          onActionPress={() => {
            void refetch();
          }}
        />
      );
    }

    if (!hasAnyMatches) {
      return (
        <ScreenFeedbackState
          testID="search-no-results-state"
          title={`Couldn't find "${trimmedQuery}"`}
          message="Try searching again using a different spelling or keyword."
        />
      );
    }

    return (
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: spacing.xs,
          paddingBottom: bottomContentPadding,
        }}
        ListHeaderComponent={
          <View>
            {data?.topArtist ? (
              <TopArtistRow
                artist={data.topArtist}
                onPressArtist={navigateToArtist}
                onToggleFollow={handleToggleFollow}
                isFollowPending={followMutation.isPending}
              />
            ) : null}

            {data?.upcomingEvent ? (
              <UpcomingEventRow
                eventItem={data.upcomingEvent}
                onPressEvent={() => navigateToArtist('laufey')}
                onToggleSave={handleToggleSaveEvent}
              />
            ) : null}

            {data?.featuring ? (
              <FeaturingCarousel
                section={data.featuring}
                onPressItem={handlePressFeaturing}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <SearchResultRow
            item={item}
            onPressItem={handlePressResult}
            onToggleSave={handleToggleSaveResult}
            onPressOverflow={handleOverflowMenu}
          />
        )}
      />
    );
  };

  return (
    <View style={styles.container}>
      <SearchHeader
        topInset={insets.top}
        queryText={queryText}
        autoFocusInput={autoFocusInput}
        filters={visibleFilters}
        activeFilter={activeFilter}
        onChangeQuery={setQueryText}
        onClearQuery={() => setQueryText('')}
        onCancel={handleCancel}
        onToggleFilter={handleToggleFilter}
      />

      <View style={styles.body}>{renderBody()}</View>
    </View>
  );
}

interface UpcomingEventRowProps {
  eventItem: ArtistEventItem;
  onPressEvent: () => void;
  onToggleSave: (eventItem: ArtistEventItem) => void;
}

function UpcomingEventRow({
  eventItem,
  onPressEvent,
  onToggleSave,
}: UpcomingEventRowProps) {
  return (
    <View style={styles.eventRow}>
      <Pressable
        testID={`upcoming-event-row-${eventItem.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${eventItem.title}, ${eventItem.monthShort} ${eventItem.dayOfMonth}, ${eventItem.subtitle}`}
        onPress={onPressEvent}
        style={({ pressed }) => [
          styles.eventMainPressable,
          pressed && styles.pressed,
        ]}
      >
        <EventCalendarTile
          monthShort={eventItem.monthShort}
          dayOfMonth={eventItem.dayOfMonth}
        />

        <View style={styles.eventTextBlock}>
          <Text style={styles.eventTitle} numberOfLines={1}>
            {eventItem.title}
          </Text>
          <Text style={styles.eventSubtitle} numberOfLines={1}>
            {eventItem.subtitle}
          </Text>
        </View>
      </Pressable>

      <SaveCircleButton
        testID={`search-save-event-${eventItem.id}`}
        isSaved={eventItem.isSaved}
        itemTitle={`${eventItem.title} event`}
        onPress={() => onToggleSave(eventItem)}
      />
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
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    gap: spacing.xs,
  },
  eventMainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.72,
  },
  eventTextBlock: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    ...typography.trackTitle,
    color: colors.textPrimary,
  },
  eventSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
