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
import { searchCatalog } from '@/lib/api/client';
import { presentNativeActionMenu } from '@/lib/feedback/action-menu';
import {
  musicQueryKeys,
  useToggleFollowArtistMutation,
  useToggleSavedItemMutation,
} from '@/lib/queries/music-queries';
import { colors, radius, spacing, typography } from '@/theme';
import { TAB_BAR_CONTENT_OFFSET } from '@/theme/tokens';
import type {
  SearchFilterKey,
  SearchFilterOption,
  SearchResultItem,
} from '@/types/music';
import { FeaturingCarousel } from './featuring-carousel';
import { SearchResultRow } from './search-result-row';
import { SearchStickyHeader } from './search-sticky-header';
import { TopArtistRow } from './top-artist-row';
import { UpcomingEventRow } from './upcoming-event-row';

export function SearchResultsScreen() {
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  const [previousInitialQuery, setPreviousInitialQuery] = useState(initialQuery);
  const [queryText, setQueryText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilters, setCachedFilters] = useState<SearchFilterOption[]>([]);

  if (initialQuery !== previousInitialQuery) {
    setPreviousInitialQuery(initialQuery);
    setQueryText(initialQuery);
  }

  const trimmedQuery = queryText.trim();

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.search(trimmedQuery, activeFilter),
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
    enabled: trimmedQuery.length > 0,
  });

  if (data?.filters && data.filters.length > 0 && data.filters !== cachedFilters) {
    setCachedFilters(data.filters);
  }

  const toggleFollowMutation = useToggleFollowArtistMutation();
  const toggleSavedMutation = useToggleSavedItemMutation();

  const filters = data?.filters ?? cachedFilters;

  const navigateToArtist = (slug: string) => {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug },
    });
  };

  const handleCancel = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  };

  const handleClearQuery = () => {
    setQueryText('');
    setActiveFilter('all');
  };

  const handleSelectFilter = (filterKey: Exclude<SearchFilterKey, 'all'>) => {
    setActiveFilter((previous) => (previous === filterKey ? 'all' : filterKey));
  };

  const handleToggleFollow = (slug: string) => {
    toggleFollowMutation.mutate({ slug });
  };

  const handleToggleSave = (itemId: string) => {
    toggleSavedMutation.mutate({ itemId });
  };

  const handleOpenOverflowMenu = (result: SearchResultItem) => {
    presentNativeActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          handleToggleSave(result.id);
        },
      },
      {
        label: 'Go to Artist',
        onPress: () => {
          navigateToArtist(result.artistSlug);
        },
      },
    ]);
  };

  const hasNoResults =
    Boolean(data) &&
    !data?.topArtist &&
    !data?.upcomingEvent &&
    !data?.featuring &&
    (data?.results.length ?? 0) === 0;

  const renderListHeader = () => {
    if (!data) {
      return null;
    }

    return (
      <View style={styles.headerSections}>
        {data.topArtist ? (
          <TopArtistRow
            artist={data.topArtist}
            onPressArtist={navigateToArtist}
            onToggleFollow={handleToggleFollow}
            isFollowPending={toggleFollowMutation.isPending}
          />
        ) : null}

        {data.upcomingEvent ? (
          <UpcomingEventRow
            event={data.upcomingEvent}
            onToggleSave={handleToggleSave}
            isSavePending={toggleSavedMutation.isPending}
          />
        ) : null}

        {data.featuring ? (
          <FeaturingCarousel
            section={data.featuring}
            onPressItem={navigateToArtist}
          />
        ) : null}
      </View>
    );
  };

  const renderBody = () => {
    if (trimmedQuery.length === 0) {
      return (
        <View style={styles.centeredState}>
          <Text style={styles.stateTitle}>Find what you want to hear</Text>
          <Text style={styles.stateDescription}>
            Search for songs, artists, albums, or playlists
          </Text>
        </View>
      );
    }

    if (isError && !data) {
      return (
        <View style={styles.centeredState}>
          <Text style={styles.stateTitle}>Something went wrong</Text>
          <Text style={styles.stateDescription}>
            Unable to load search results. Please try again.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try again"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => {
              void refetch();
            }}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      );
    }

    if ((isLoading || isFetching) && !data) {
      return (
        <View style={styles.centeredState}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      );
    }

    if (hasNoResults) {
      return (
        <View style={styles.centeredState}>
          <Text style={styles.stateTitle}>
            No results found for &ldquo;{trimmedQuery}&rdquo;
          </Text>
          <Text style={styles.stateDescription}>
            Check the spelling or try a different keyword.
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={data?.results ?? []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={renderListHeader}
        renderItem={({ item }) => (
          <SearchResultRow
            result={item}
            onPressRow={navigateToArtist}
            onToggleSave={handleToggleSave}
            onOpenOverflowMenu={handleOpenOverflowMenu}
            isSavePending={toggleSavedMutation.isPending}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + TAB_BAR_CONTENT_OFFSET },
        ]}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <SearchStickyHeader
        query={queryText}
        onChangeQuery={setQueryText}
        onClearQuery={handleClearQuery}
        onCancel={handleCancel}
        autoFocus={initialQuery.trim().length === 0}
        filters={filters}
        activeFilter={activeFilter}
        onSelectFilter={handleSelectFilter}
      />

      {renderBody()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerSections: {
    paddingTop: spacing.xs,
  },
  listContent: {
    flexGrow: 1,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  stateTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  stateDescription: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    ...typography.body,
    fontWeight: '700',
    color: colors.black,
  },
  pressed: {
    opacity: 0.72,
  },
});
