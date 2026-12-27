import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FollowButton } from '@/components/ui/follow-button';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import {
  useSearchCatalogQuery,
  useToggleArtistFollowMutation,
  useToggleSavedItemMutation,
} from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  showNativeActionSheet,
  triggerSelectionHaptic,
} from '@/lib/ui/native-actions';
import { colors, layout, radius, spacing } from '@/theme/tokens';
import type {
  ArtistEventItem,
  FeaturingSection,
  SearchFilterKey,
  SearchFilterOption,
  SearchResponse,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery: string;
}

export function SearchResultsScreen({
  initialQuery,
}: SearchResultsScreenProps) {
  const [queryText, setQueryText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilters, setCachedFilters] = useState<SearchFilterOption[]>([]);

  const trimmedQuery = queryText.trim();
  const shouldAutoFocus = initialQuery.trim().length === 0;

  const { data, isLoading, isFetching, isError, error, refetch } =
    useSearchCatalogQuery(trimmedQuery, activeFilter);
  const followArtistMutation = useToggleArtistFollowMutation();
  const saveCatalogItemMutation = useToggleSavedItemMutation();

  const availableFilters =
    data && data.filters.length > 0 ? data.filters : cachedFilters;

  const preserveFilters = useCallback(() => {
    if (data && data.filters.length > 0) {
      setCachedFilters(data.filters);
    }
  }, [data]);

  const handleChangeQuery = useCallback(
    (nextQuery: string) => {
      preserveFilters();
      setQueryText(nextQuery);
    },
    [preserveFilters],
  );

  const handleCancelSearch = useCallback(() => {
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }, []);

  const handleClearQuery = useCallback(() => {
    triggerSelectionHaptic();
    preserveFilters();
    setQueryText('');
  }, [preserveFilters]);

  const handleToggleFilter = useCallback(
    (filterKey: Exclude<SearchFilterKey, 'all'>) => {
      triggerSelectionHaptic();
      preserveFilters();
      setActiveFilter((currentFilter) => {
        if (currentFilter === filterKey) {
          return 'all';
        }
        return filterKey;
      });
    },
    [preserveFilters],
  );

  const handleOpenArtist = useCallback((artistSlug: string) => {
    triggerSelectionHaptic();
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug: artistSlug },
    });
  }, []);

  const handleToggleFollow = useCallback(
    (artistSlug: string) => {
      followArtistMutation.mutate({ slug: artistSlug });
    },
    [followArtistMutation],
  );

  const handleToggleSaved = useCallback(
    (itemId: string) => {
      saveCatalogItemMutation.mutate({ itemId });
    },
    [saveCatalogItemMutation],
  );

  const handleOpenOverflowMenu = useCallback(
    (resultItem: SearchResultItem) => {
      triggerSelectionHaptic();
      showNativeActionSheet(resultItem.title, [
        {
          label: resultItem.isSaved ? 'Remove from Library' : 'Save to Library',
          onPress: () => {
            handleToggleSaved(resultItem.id);
          },
        },
        {
          label: 'Go to Artist',
          onPress: () => {
            handleOpenArtist(resultItem.artistSlug);
          },
        },
      ]);
    },
    [handleOpenArtist, handleToggleSaved],
  );

  const handleRetrySearch = useCallback(() => {
    triggerSelectionHaptic();
    void refetch();
  }, [refetch]);

  const hasSearchContent = hasAnySearchResults(data);

  return (
    <View style={styles.screen}>
      {/* Search input and filter chips header */}
      <SafeAreaView style={styles.headerContainer} edges={['top']}>
        <View style={styles.searchBarRow}>
          <View style={styles.searchInputBox}>
            <TextInput
              testID="search-input"
              accessibilityLabel="Search catalog"
              value={queryText}
              onChangeText={handleChangeQuery}
              placeholder="What do you want to listen to?"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              autoFocus={shouldAutoFocus}
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={colors.accent}
              style={styles.searchInput}
            />

            {queryText.length > 0 ? (
              <Pressable
                testID="search-clear-button"
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={handleClearQuery}
                hitSlop={12}
                style={({ pressed }) => [
                  styles.clearButton,
                  pressed && styles.pressedFade,
                ]}
              >
                <SymbolView
                  name="xmark"
                  size={14}
                  tintColor={colors.textSecondary}
                />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            testID="search-cancel-button"
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={handleCancelSearch}
            style={({ pressed }) => [
              styles.cancelButton,
              pressed && styles.pressedFade,
            ]}
          >
            <Text style={styles.cancelLabel}>Cancel</Text>
          </Pressable>
        </View>

        {availableFilters.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.filterScrollView}
            contentContainerStyle={styles.filterChipRow}
          >
            {availableFilters.map((filterOption) => {
              const isFilterActive = activeFilter === filterOption.key;

              return (
                <Pressable
                  key={filterOption.key}
                  testID={`filter-chip-${filterOption.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={filterOption.label}
                  accessibilityState={{ selected: isFilterActive }}
                  onPress={() => handleToggleFilter(filterOption.key)}
                  hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    isFilterActive && styles.filterChipActive,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipLabel,
                      isFilterActive && styles.filterChipLabelActive,
                    ]}
                  >
                    {filterOption.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </SafeAreaView>

      {/* Search body and edge states */}
      <View style={styles.bodyContainer}>
        {trimmedQuery.length === 0 ? (
          <View testID="search-empty-prompt" style={styles.centeredState}>
            <Text style={styles.stateMessage}>
              Search for artists, songs, albums, or playlists
            </Text>
          </View>
        ) : isLoading || (isFetching && !data) ? (
          <View testID="search-loading-state" style={styles.centeredState}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : isError && !data ? (
          <View testID="search-error-state" style={styles.centeredState}>
            <Text style={styles.stateMessage}>
              {error instanceof Error
                ? error.message
                : 'Unable to load search results.'}
            </Text>

            <Pressable
              testID="search-retry-button"
              accessibilityRole="button"
              accessibilityLabel="Retry"
              onPress={handleRetrySearch}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressedScale,
              ]}
            >
              <Text style={styles.retryButtonLabel}>Retry</Text>
            </Pressable>
          </View>
        ) : data && !hasSearchContent && !isFetching ? (
          <View testID="search-no-results" style={styles.centeredState}>
            <Text style={styles.stateMessage}>
              No results found for &ldquo;{trimmedQuery}&rdquo;
            </Text>
          </View>
        ) : data ? (
          <FlatList
            data={data.results}
            keyExtractor={(resultItem) => resultItem.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.resultsListContent}
            ListHeaderComponent={
              <SearchResultsHeader
                topArtist={data.topArtist}
                upcomingEvent={data.upcomingEvent}
                featuring={data.featuring}
                isFollowPending={followArtistMutation.isPending}
                onOpenArtist={handleOpenArtist}
                onToggleFollow={handleToggleFollow}
                onToggleSaved={handleToggleSaved}
              />
            }
            renderItem={({ item: resultItem }) => (
              <SearchResultRow
                resultItem={resultItem}
                onOpenArtist={handleOpenArtist}
                onOpenOverflowMenu={handleOpenOverflowMenu}
                onToggleSaved={handleToggleSaved}
              />
            )}
          />
        ) : null}
      </View>
    </View>
  );
}

interface SearchResultsHeaderProps {
  topArtist: TopArtistSummary | null;
  upcomingEvent: ArtistEventItem | null;
  featuring: FeaturingSection | null;
  isFollowPending: boolean;
  onOpenArtist: (artistSlug: string) => void;
  onToggleFollow: (artistSlug: string) => void;
  onToggleSaved: (itemId: string) => void;
}

function SearchResultsHeader({
  topArtist,
  upcomingEvent,
  featuring,
  isFollowPending,
  onOpenArtist,
  onToggleFollow,
  onToggleSaved,
}: SearchResultsHeaderProps) {
  if (!topArtist && !upcomingEvent && !featuring) {
    return null;
  }

  return (
    <View>
      {topArtist ? (
        <Pressable
          testID="top-artist-row"
          accessibilityRole="button"
          accessibilityLabel={`${topArtist.name}, ${topArtist.subtitle}`}
          onPress={() => onOpenArtist(topArtist.slug)}
          style={({ pressed }) => [
            styles.topArtistRow,
            pressed && styles.rowPressed,
          ]}
        >
          <Image
            source={IMAGE_ASSETS[topArtist.imageKey]}
            style={styles.artistAvatar}
            contentFit="cover"
          />

          <View style={styles.rowTextColumn}>
            <View style={styles.artistNameRow}>
              <Text style={styles.artistName} numberOfLines={1}>
                {topArtist.name}
              </Text>

              {topArtist.verified ? (
                <SymbolView
                  name="checkmark.seal.fill"
                  tintColor={colors.verifiedBlue}
                  size={15}
                  style={styles.verifiedBadge}
                />
              ) : null}
            </View>

            <Text style={styles.rowSubtitle} numberOfLines={1}>
              {topArtist.subtitle}
            </Text>
          </View>

          <FollowButton
            isFollowing={topArtist.isFollowing}
            artistName={topArtist.name}
            onPress={() => onToggleFollow(topArtist.slug)}
            disabled={isFollowPending}
            testID="search-follow-button"
          />
        </Pressable>
      ) : null}

      {upcomingEvent ? (
        <View testID="upcoming-event-row" style={styles.upcomingEventRow}>
          <View style={styles.eventDateBox}>
            <Text style={styles.eventMonth}>{upcomingEvent.monthShort}</Text>
            <Text style={styles.eventDay}>{upcomingEvent.dayOfMonth}</Text>
          </View>

          <View style={styles.rowTextColumn}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {upcomingEvent.title}
            </Text>
            <Text style={styles.rowSubtitle} numberOfLines={1}>
              {upcomingEvent.subtitle}
            </Text>
          </View>

          <SaveToggleButton
            isSaved={upcomingEvent.isSaved}
            itemTitle={upcomingEvent.title}
            onPress={() => onToggleSaved(upcomingEvent.id)}
            testID={`save-button-${upcomingEvent.id}`}
          />
        </View>
      ) : null}

      {featuring && featuring.items.length > 0 ? (
        <View style={styles.featuringSection}>
          <Text style={styles.featuringHeading}>{featuring.heading}</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.featuringCardsRow}
          >
            {featuring.items.map((featuringItem) => (
              <Pressable
                key={featuringItem.id}
                testID={`featuring-card-${featuringItem.id}`}
                accessibilityRole="button"
                accessibilityLabel={featuringItem.title}
                onPress={() => onOpenArtist(featuringItem.artistSlug)}
                style={({ pressed }) => [
                  styles.featuringCard,
                  pressed && styles.pressedFade,
                ]}
              >
                <Image
                  source={IMAGE_ASSETS[featuringItem.imageKey]}
                  style={styles.featuringArtwork}
                  contentFit="cover"
                />

                <Text style={styles.featuringTitle} numberOfLines={2}>
                  {featuringItem.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

interface SearchResultRowProps {
  resultItem: SearchResultItem;
  onOpenArtist: (artistSlug: string) => void;
  onOpenOverflowMenu: (resultItem: SearchResultItem) => void;
  onToggleSaved: (itemId: string) => void;
}

function SearchResultRow({
  resultItem,
  onOpenArtist,
  onOpenOverflowMenu,
  onToggleSaved,
}: SearchResultRowProps) {
  return (
    <Pressable
      testID={`search-result-${resultItem.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${resultItem.title}, ${resultItem.subtitle}`}
      onPress={() => onOpenArtist(resultItem.artistSlug)}
      style={({ pressed }) => [styles.resultRow, pressed && styles.rowPressed]}
    >
      <Image
        source={IMAGE_ASSETS[resultItem.imageKey]}
        style={[
          styles.resultArtwork,
          resultItem.type === 'profile' && styles.profileArtwork,
        ]}
        contentFit="cover"
      />

      <View style={styles.rowTextColumn}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {resultItem.title}
        </Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {resultItem.subtitle}
        </Text>
      </View>

      <View style={styles.resultActions}>
        {resultItem.hasOverflowMenu ? (
          <Pressable
            testID={`overflow-button-${resultItem.id}`}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${resultItem.title}`}
            onPress={() => onOpenOverflowMenu(resultItem)}
            style={({ pressed }) => [
              styles.overflowButton,
              pressed && styles.pressedScale,
            ]}
          >
            <SymbolView
              name="ellipsis"
              size={18}
              tintColor={colors.textSecondary}
            />
          </Pressable>
        ) : null}

        <SaveToggleButton
          isSaved={resultItem.isSaved}
          itemTitle={resultItem.title}
          onPress={() => onToggleSaved(resultItem.id)}
          testID={`save-button-${resultItem.id}`}
        />
      </View>
    </Pressable>
  );
}

function hasAnySearchResults(data: SearchResponse | undefined): boolean {
  if (!data) {
    return false;
  }

  return Boolean(
    data.topArtist ||
      data.upcomingEvent ||
      (data.featuring && data.featuring.items.length > 0) ||
      data.results.length > 0,
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerContainer: {
    backgroundColor: colors.searchHeaderBackground,
    paddingBottom: spacing.md,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  searchInputBox: {
    flex: 1,
    height: 34,
    backgroundColor: colors.searchInputBackground,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    paddingVertical: 0,
  },
  clearButton: {
    marginLeft: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    marginLeft: spacing.md,
    minHeight: layout.minTouchTarget,
    marginVertical: -5,
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  filterScrollView: {
    marginTop: spacing.md,
  },
  filterChipRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  filterChip: {
    height: 32,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.chipBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.accent,
  },
  filterChipLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  filterChipLabelActive: {
    color: colors.textOnLight,
    fontWeight: '700',
  },
  bodyContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  resultsListContent: {
    paddingBottom: layout.tabBarClearance,
  },
  topArtistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  artistAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  artistNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  artistName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  verifiedBadge: {
    marginLeft: 5,
  },
  upcomingEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: spacing.sm,
  },
  eventDateBox: {
    width: 48,
    height: 48,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMonth: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
  },
  eventDay: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  featuringSection: {
    marginTop: spacing.lg,
  },
  featuringHeading: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  featuringCardsRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  featuringCard: {
    width: 126,
  },
  featuringArtwork: {
    width: 126,
    height: 126,
    borderRadius: radius.xs,
  },
  featuringTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: spacing.sm,
    lineHeight: 17,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: spacing.sm,
  },
  resultArtwork: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
  profileArtwork: {
    borderRadius: 24,
  },
  rowTextColumn: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.xs,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  rowSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  resultActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overflowButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  pressedFade: {
    opacity: 0.72,
  },
  pressedScale: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingBottom: layout.tabBarClearance,
    gap: spacing.lg,
  },
  stateMessage: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  retryButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonLabel: {
    color: colors.textOnLight,
    fontSize: 14,
    fontWeight: '700',
  },
});
