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
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeaturingCarousel } from '@/features/search-results/featuring-carousel';
import { SearchHeader } from '@/features/search-results/search-header';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { TopArtistRow } from '@/features/search-results/top-artist-row';
import { UpcomingEventRow } from '@/features/search-results/upcoming-event-row';
import {
  useToggleFollowMutation,
  useToggleSaveMutation,
} from '@/hooks/use-music-mutations';
import { searchCatalog } from '@/lib/api/client';
import { presentActionMenu } from '@/lib/native-sheet';
import { queryKeys } from '@/lib/query-keys';
import {
  colors,
  radius,
  spacing,
  TAB_BAR_CONTENT_HEIGHT,
  typography,
} from '@/theme';
import type { SearchFilterKey, SearchResultItem } from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery?: string;
}

export function SearchResultsScreen({
  initialQuery = '',
}: SearchResultsScreenProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  const trimmedQuery = query.trim();

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.search(trimmedQuery, activeFilter),
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
  });

  const followMutation = useToggleFollowMutation();
  const saveMutation = useToggleSaveMutation();

  const handleOpenArtist = (slug: string) => {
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

  const handleToggleFilter = (key: Exclude<SearchFilterKey, 'all'>) => {
    setActiveFilter((current) => (current === key ? 'all' : key));
  };

  const handlePressOverflow = (item: SearchResultItem) => {
    presentActionMenu(item.title, [
      {
        label: item.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => {
          saveMutation.mutate({ itemId: item.id, saved: !item.isSaved });
        },
      },
      {
        label: 'Go to Artist',
        onPress: () => handleOpenArtist(item.artistSlug),
      },
    ]);
  };

  const results = data?.results ?? [];
  const hasAnyContent = Boolean(
    data?.topArtist ||
      data?.upcomingEvent ||
      data?.featuring ||
      results.length > 0,
  );
  const isInitialLoad = isLoading || (isFetching && !data);
  const bottomPadding =
    TAB_BAR_CONTENT_HEIGHT + Math.max(insets.bottom, 8) + 24;

  return (
    <View style={styles.container}>
      <SearchHeader
        topInset={insets.top}
        query={query}
        autoFocus={initialQuery.trim().length === 0}
        filters={data?.filters ?? []}
        activeFilter={activeFilter}
        onChangeQuery={setQuery}
        onClearQuery={() => setQuery('')}
        onCancel={handleCancel}
        onToggleFilter={handleToggleFilter}
      />

      {isInitialLoad ? (
        <View style={styles.centerState}>
          <ActivityIndicator
            testID="search-loading-indicator"
            color={colors.accent}
            size="large"
          />
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Text style={styles.stateTitle}>Something went wrong</Text>
          <Text style={styles.stateBody}>
            Unable to load search results right now.
          </Text>
          <Pressable
            testID="search-retry-button"
            accessibilityRole="button"
            accessibilityLabel="Retry search"
            onPress={() => {
              void refetch();
            }}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryLabel}>Retry</Text>
          </Pressable>
        </View>
      ) : trimmedQuery.length === 0 ? (
        <View style={styles.centerState}>
          <Text style={styles.stateTitle}>Play what you love</Text>
          <Text style={styles.stateBody}>
            Search for artists, songs, albums, and playlists.
          </Text>
        </View>
      ) : !hasAnyContent ? (
        <View style={styles.centerState} testID="search-empty-state">
          <Text style={styles.stateTitle}>
            No results found for &ldquo;{trimmedQuery}&rdquo;
          </Text>
          <Text style={styles.stateBody}>
            Check the spelling or try searching for something else.
          </Text>
        </View>
      ) : (
        <FlatList
          testID="search-results-list"
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPadding },
          ]}
          ListHeaderComponent={
            <View>
              {data?.topArtist ? (
                <TopArtistRow
                  artist={data.topArtist}
                  onPressArtist={handleOpenArtist}
                  onToggleFollow={(slug) => followMutation.mutate({ slug })}
                  isFollowPending={followMutation.isPending}
                />
              ) : null}

              {data?.upcomingEvent ? (
                <UpcomingEventRow
                  event={data.upcomingEvent}
                  onPressEvent={() => {
                    if (data.topArtist) {
                      handleOpenArtist(data.topArtist.slug);
                    }
                  }}
                  onToggleSave={(itemId) => saveMutation.mutate({ itemId })}
                  isSavePending={saveMutation.isPending}
                />
              ) : null}

              {data?.featuring ? (
                <FeaturingCarousel
                  featuring={data.featuring}
                  onPressItem={(item) => handleOpenArtist(item.artistSlug)}
                />
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <SearchResultRow
              item={item}
              onPressItem={(selected) => handleOpenArtist(selected.artistSlug)}
              onToggleSave={(itemId) => saveMutation.mutate({ itemId })}
              onPressOverflow={handlePressOverflow}
              isSavePending={saveMutation.isPending}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingTop: 8,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  stateTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  stateBody: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textOnLight,
  },
  pressed: {
    opacity: 0.72,
  },
});
