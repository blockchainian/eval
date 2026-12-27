import { useCallback, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventDateBadge } from '@/components/ui/event-date-badge';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import {
  useSearchQuery,
  useToggleFollowMutation,
  useToggleSavedItemMutation,
} from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius } from '@/theme';
import type {
  ArtistEventItem,
  FeaturingSection,
  SearchFilterKey,
  SearchFilterOption,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery?: string;
}

export function SearchResultsScreen({
  initialQuery = '',
}: SearchResultsScreenProps) {
  const insets = useSafeAreaInsets();
  const [queryText, setQueryText] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilterOptions, setCachedFilterOptions] = useState<
    SearchFilterOption[]
  >([]);

  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setQueryText(initialQuery);
  }

  const trimmedQuery = queryText.trim();
  const {
    data: searchData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useSearchQuery(queryText, activeFilter);

  const toggleFollowMutation = useToggleFollowMutation();
  const toggleSavedMutation = useToggleSavedItemMutation();

  if (
    searchData?.filters &&
    searchData.filters.length > 0 &&
    searchData.filters !== cachedFilterOptions
  ) {
    setCachedFilterOptions(searchData.filters);
  }

  const visibleFilterOptions =
    searchData?.filters && searchData.filters.length > 0
      ? searchData.filters
      : cachedFilterOptions;

  const handleClearQuery = useCallback(() => {
    setQueryText('');
  }, []);

  const handleCancelSearch = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }, []);

  const handleSelectFilter = useCallback((filterKey: Exclude<SearchFilterKey, 'all'>) => {
    triggerSelectionHaptic();
    setActiveFilter((currentFilter) =>
      currentFilter === filterKey ? 'all' : filterKey,
    );
  }, []);

  const handleNavigateToArtist = useCallback((artistSlug: string) => {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug: artistSlug },
    });
  }, []);

  const handleToggleFollow = useCallback(
    (artistSlug: string) => {
      toggleFollowMutation.mutate({ slug: artistSlug });
    },
    [toggleFollowMutation],
  );

  const handleToggleSaved = useCallback(
    (itemId: string) => {
      toggleSavedMutation.mutate({ itemId });
    },
    [toggleSavedMutation],
  );

  const handleOpenResultOverflowMenu = useCallback(
    (resultItem: SearchResultItem) => {
      const saveActionLabel = resultItem.isSaved
        ? 'Remove from Library'
        : 'Save to Library';

      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            title: resultItem.title,
            options: [saveActionLabel, 'Go to Artist', 'Cancel'],
            cancelButtonIndex: 2,
          },
          (buttonIndex) => {
            if (buttonIndex === 0) {
              handleToggleSaved(resultItem.id);
            } else if (buttonIndex === 1) {
              handleNavigateToArtist(resultItem.artistSlug);
            }
          },
        );
      } else {
        Alert.alert(resultItem.title, undefined, [
          {
            text: saveActionLabel,
            onPress: () => handleToggleSaved(resultItem.id),
          },
          {
            text: 'Go to Artist',
            onPress: () => handleNavigateToArtist(resultItem.artistSlug),
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]);
      }
    },
    [handleNavigateToArtist, handleToggleSaved],
  );

  const hasQuery = trimmedQuery.length > 0;
  const shouldShowSearchContent = hasQuery && Boolean(searchData) && !isError;
  const resultItems = shouldShowSearchContent ? (searchData?.results ?? []) : [];

  const hasHeaderSections = Boolean(
    searchData?.topArtist ||
      searchData?.upcomingEvent ||
      searchData?.featuring,
  );

  const hasNoSearchMatches =
    hasQuery &&
    !isLoading &&
    !isFetching &&
    !isError &&
    !hasHeaderSections &&
    resultItems.length === 0;

  const isEmptyCenterLayout =
    !hasQuery || (isLoading && !searchData) || isError || hasNoSearchMatches;

  const renderSearchResultRow = useCallback(
    ({ item: resultItem }: ListRenderItemInfo<SearchResultItem>) => (
      <SearchResultRow
        resultItem={resultItem}
        onNavigateToArtist={handleNavigateToArtist}
        onToggleSaved={handleToggleSaved}
        onOpenOverflowMenu={handleOpenResultOverflowMenu}
      />
    ),
    [handleNavigateToArtist, handleOpenResultOverflowMenu, handleToggleSaved],
  );

  const keyExtractor = useCallback(
    (resultItem: SearchResultItem) => resultItem.id,
    [],
  );

  const renderListHeader = () => {
    if (!shouldShowSearchContent || !searchData) {
      return null;
    }

    return (
      <View>
        {searchData.topArtist ? (
          <TopArtistResultRow
            topArtist={searchData.topArtist}
            onNavigateToArtist={handleNavigateToArtist}
            onToggleFollow={handleToggleFollow}
          />
        ) : null}

        {searchData.upcomingEvent ? (
          <UpcomingEventResultRow
            upcomingEvent={searchData.upcomingEvent}
            onToggleSaved={handleToggleSaved}
          />
        ) : null}

        {searchData.featuring ? (
          <FeaturingCarouselSection
            featuringSection={searchData.featuring}
            onNavigateToArtist={handleNavigateToArtist}
          />
        ) : null}
      </View>
    );
  };

  const renderListEmpty = () => {
    if (!hasQuery) {
      return (
        <View style={styles.stateContainer}>
          <Text style={styles.stateMessage}>
            Search for songs, artists, albums, or playlists
          </Text>
        </View>
      );
    }

    if (isLoading && !searchData) {
      return (
        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      );
    }

    if (isError) {
      return (
        <View style={styles.stateContainer}>
          <Text style={styles.stateMessage}>
            Unable to load search results.
          </Text>
          <Pressable
            onPress={() => {
              void refetch();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry search"
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryButtonPressed,
            ]}
          >
            <Text style={styles.retryButtonLabel}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    if (hasNoSearchMatches) {
      return (
        <View style={styles.stateContainer}>
          <Text style={styles.stateMessage}>
            No results found for &ldquo;{trimmedQuery}&rdquo;
          </Text>
        </View>
      );
    }

    return null;
  };

  return (
    <View style={styles.screenContainer}>
      <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
        <View style={styles.searchInputRow}>
          <View style={styles.searchInputPill}>
            <TextInput
              testID="search-results-input"
              value={queryText}
              onChangeText={setQueryText}
              style={styles.searchTextInput}
              placeholder="What do you want to listen to?"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              autoFocus={initialQuery.trim().length === 0}
            />

            {queryText.length > 0 ? (
              <Pressable
                testID="search-results-clear-button"
                onPress={handleClearQuery}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={({ pressed }) => pressed && styles.pressedControl}
              >
                <SymbolView
                  name="xmark"
                  tintColor={colors.textSecondary}
                  size={16}
                />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            testID="search-results-cancel-button"
            onPress={handleCancelSearch}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
            style={({ pressed }) => pressed && styles.pressedControl}
          >
            <Text style={styles.cancelButtonLabel}>Cancel</Text>
          </Pressable>
        </View>

        {visibleFilterOptions.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.filterChipsScroll}
            contentContainerStyle={styles.filterChipsContent}
          >
            {visibleFilterOptions.map((filterOption) => {
              const isSelected = activeFilter === filterOption.key;

              return (
                <Pressable
                  key={filterOption.key}
                  testID={`filter-chip-${filterOption.key}`}
                  onPress={() => handleSelectFilter(filterOption.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    isSelected
                      ? styles.filterChipActive
                      : styles.filterChipInactive,
                    pressed && styles.pressedControl,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipLabel,
                      isSelected
                        ? styles.filterChipLabelActive
                        : styles.filterChipLabelInactive,
                    ]}
                  >
                    {filterOption.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      <FlatList
        testID="search-results-list"
        data={resultItems}
        keyExtractor={keyExtractor}
        renderItem={renderSearchResultRow}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderListEmpty}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.resultsListContent,
          isEmptyCenterLayout && styles.resultsListContentCentered,
        ]}
      />
    </View>
  );
}

interface TopArtistResultRowProps {
  topArtist: TopArtistSummary;
  onNavigateToArtist: (artistSlug: string) => void;
  onToggleFollow: (artistSlug: string) => void;
}

function TopArtistResultRow({
  topArtist,
  onNavigateToArtist,
  onToggleFollow,
}: TopArtistResultRowProps) {
  return (
    <Pressable
      testID={`top-artist-row-${topArtist.slug}`}
      onPress={() => onNavigateToArtist(topArtist.slug)}
      accessibilityRole="button"
      accessibilityLabel={`${topArtist.name}, ${topArtist.subtitle}`}
      style={({ pressed }) => [
        styles.topArtistRow,
        pressed && styles.rowPressed,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[topArtist.imageKey]}
        style={styles.topArtistAvatar}
        contentFit="cover"
      />

      <View style={styles.rowTextColumn}>
        <View style={styles.topArtistNameRow}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {topArtist.name}
          </Text>

          {topArtist.verified ? (
            <SymbolView
              name="checkmark.seal.fill"
              tintColor={colors.verifiedBlue}
              size={15}
            />
          ) : null}
        </View>

        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {topArtist.subtitle}
        </Text>
      </View>

      <FollowPillButton
        testID={`search-follow-button-${topArtist.slug}`}
        isFollowing={topArtist.isFollowing}
        artistName={topArtist.name}
        onPress={() => onToggleFollow(topArtist.slug)}
      />
    </Pressable>
  );
}

interface UpcomingEventResultRowProps {
  upcomingEvent: ArtistEventItem;
  onToggleSaved: (itemId: string) => void;
}

function UpcomingEventResultRow({
  upcomingEvent,
  onToggleSaved,
}: UpcomingEventResultRowProps) {
  return (
    <View
      testID={`upcoming-event-row-${upcomingEvent.id}`}
      style={styles.upcomingEventRow}
    >
      <EventDateBadge
        monthShort={upcomingEvent.monthShort}
        dayOfMonth={upcomingEvent.dayOfMonth}
      />

      <View style={styles.rowTextColumn}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {upcomingEvent.title}
        </Text>

        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {upcomingEvent.subtitle}
        </Text>
      </View>

      <SaveToggleButton
        testID={`save-toggle-${upcomingEvent.id}`}
        isSaved={upcomingEvent.isSaved}
        itemTitle={upcomingEvent.title}
        onPress={() => onToggleSaved(upcomingEvent.id)}
      />
    </View>
  );
}

interface FeaturingCarouselSectionProps {
  featuringSection: FeaturingSection;
  onNavigateToArtist: (artistSlug: string) => void;
}

function FeaturingCarouselSection({
  featuringSection,
  onNavigateToArtist,
}: FeaturingCarouselSectionProps) {
  return (
    <View>
      <Text style={styles.featuringHeading}>{featuringSection.heading}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.featuringCarousel}
        contentContainerStyle={styles.featuringCarouselContent}
      >
        {featuringSection.items.map((featuringItem) => (
          <Pressable
            key={featuringItem.id}
            onPress={() => onNavigateToArtist(featuringItem.artistSlug)}
            accessibilityRole="button"
            accessibilityLabel={featuringItem.title}
            style={({ pressed }) => [
              styles.featuringCard,
              pressed && styles.pressedControl,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[featuringItem.imageKey]}
              style={styles.featuringArtwork}
              contentFit="cover"
            />

            <Text style={styles.featuringCardTitle} numberOfLines={2}>
              {featuringItem.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

interface SearchResultRowProps {
  resultItem: SearchResultItem;
  onNavigateToArtist: (artistSlug: string) => void;
  onToggleSaved: (itemId: string) => void;
  onOpenOverflowMenu: (resultItem: SearchResultItem) => void;
}

function SearchResultRow({
  resultItem,
  onNavigateToArtist,
  onToggleSaved,
  onOpenOverflowMenu,
}: SearchResultRowProps) {
  return (
    <View
      testID={`search-result-row-${resultItem.id}`}
      style={styles.searchResultRow}
    >
      <Pressable
        onPress={() => onNavigateToArtist(resultItem.artistSlug)}
        accessibilityRole="button"
        accessibilityLabel={`${resultItem.title}, ${resultItem.subtitle}`}
        style={({ pressed }) => [
          styles.searchResultMainArea,
          pressed && styles.rowPressed,
        ]}
      >
        <Image
          source={IMAGE_ASSETS[resultItem.imageKey]}
          style={[
            styles.resultArtwork,
            resultItem.type === 'profile' && styles.resultArtworkProfile,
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
      </Pressable>

      <View style={styles.resultActions}>
        {resultItem.hasOverflowMenu ? (
          <Pressable
            testID={`result-overflow-${resultItem.id}`}
            onPress={() => onOpenOverflowMenu(resultItem)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${resultItem.title}`}
            style={({ pressed }) => [
              styles.overflowButton,
              pressed && styles.pressedControl,
            ]}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={18}
            />
          </Pressable>
        ) : null}

        <SaveToggleButton
          testID={`save-toggle-${resultItem.id}`}
          isSaved={resultItem.isSaved}
          itemTitle={resultItem.title}
          onPress={() => onToggleSaved(resultItem.id)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerContainer: {
    backgroundColor: colors.searchHeaderBackground,
    paddingBottom: 10,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  searchInputPill: {
    flex: 1,
    height: 34,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.searchInputBackground,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  searchTextInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    paddingVertical: 0,
  },
  cancelButtonLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  filterChipsScroll: {
    marginTop: 12,
  },
  filterChipsContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    height: 32,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.accent,
  },
  filterChipInactive: {
    backgroundColor: colors.filterChipBackground,
  },
  filterChipLabel: {
    fontSize: 13,
  },
  filterChipLabelActive: {
    color: colors.artistBackground,
    fontWeight: '600',
  },
  filterChipLabelInactive: {
    color: colors.textPrimary,
    fontWeight: '500',
  },
  resultsListContent: {
    paddingBottom: 112,
  },
  resultsListContentCentered: {
    flexGrow: 1,
  },
  topArtistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  topArtistAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  topArtistNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  upcomingEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  rowTextColumn: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  rowSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  featuringHeading: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 16,
    marginTop: 18,
    marginBottom: 12,
  },
  featuringCarousel: {
    marginBottom: 18,
  },
  featuringCarouselContent: {
    paddingHorizontal: 16,
    gap: 14,
  },
  featuringCard: {
    width: 116,
  },
  featuringArtwork: {
    width: 116,
    height: 116,
    borderRadius: radius.xs,
  },
  featuringCardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 8,
    lineHeight: 17,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  searchResultMainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultArtwork: {
    width: 50,
    height: 50,
    borderRadius: radius.xs,
  },
  resultArtworkProfile: {
    borderRadius: 25,
  },
  resultActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginLeft: 8,
  },
  overflowButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 48,
    gap: 16,
  },
  stateMessage: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
  },
  retryButtonPressed: {
    opacity: 0.78,
  },
  retryButtonLabel: {
    color: colors.textOnLight,
    fontSize: 14,
    fontWeight: '600',
  },
  rowPressed: {
    opacity: 0.75,
  },
  pressedControl: {
    opacity: 0.7,
  },
});
