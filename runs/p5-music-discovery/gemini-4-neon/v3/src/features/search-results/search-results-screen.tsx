import { useState } from 'react';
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
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  searchCatalog,
  toggleArtistFollow,
  toggleSavedItem,
} from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type {
  ArtistEventItem,
  FeaturingSection,
  SearchFilterKey,
  SearchFilterOption,
  SearchResponse,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

interface FollowArtistVariables {
  slug: string;
  nextFollowing: boolean;
}

interface ToggleSaveVariables {
  itemId: string;
  nextSaved: boolean;
}

export function SearchResultsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { q } = useLocalSearchParams<{ q?: string }>();

  const initialQuery = typeof q === 'string' ? q : '';
  const [syncedInitialQuery, setSyncedInitialQuery] = useState(initialQuery);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilters, setCachedFilters] = useState<SearchFilterOption[]>([]);

  if (syncedInitialQuery !== initialQuery) {
    setSyncedInitialQuery(initialQuery);
    setSearchQuery(initialQuery);
  }

  const trimmedQuery = searchQuery.trim();
  const searchQueryKey = queryKeys.search(trimmedQuery, activeFilter);

  const {
    data: searchResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: searchQueryKey,
    queryFn: () => searchCatalog(trimmedQuery, activeFilter),
    enabled: trimmedQuery.length > 0,
  });

  const responseFilters = searchResponse?.filters;
  if (
    responseFilters &&
    responseFilters.length > 0 &&
    responseFilters !== cachedFilters
  ) {
    setCachedFilters(responseFilters);
  }

  const followArtistMutation = useMutation({
    mutationFn: ({ slug, nextFollowing }: FollowArtistVariables) =>
      toggleArtistFollow(slug, nextFollowing),
    onMutate: async ({ slug, nextFollowing }) => {
      await queryClient.cancelQueries({ queryKey: searchQueryKey });
      const previousResponse =
        queryClient.getQueryData<SearchResponse>(searchQueryKey);

      if (previousResponse?.topArtist?.slug === slug) {
        queryClient.setQueryData<SearchResponse>(searchQueryKey, {
          ...previousResponse,
          topArtist: {
            ...previousResponse.topArtist,
            isFollowing: nextFollowing,
          },
        });
      }

      return { previousResponse };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousResponse) {
        queryClient.setQueryData<SearchResponse>(
          searchQueryKey,
          context.previousResponse,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.searchRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.artistRoot });
    },
  });

  const saveItemMutation = useMutation({
    mutationFn: ({ itemId, nextSaved }: ToggleSaveVariables) =>
      toggleSavedItem(itemId, nextSaved),
    onMutate: async ({ itemId, nextSaved }) => {
      await queryClient.cancelQueries({ queryKey: searchQueryKey });
      const previousResponse =
        queryClient.getQueryData<SearchResponse>(searchQueryKey);

      if (previousResponse) {
        const updatedUpcomingEvent =
          previousResponse.upcomingEvent?.id === itemId
            ? { ...previousResponse.upcomingEvent, isSaved: nextSaved }
            : previousResponse.upcomingEvent;

        const updatedResults = previousResponse.results.map((resultItem) => {
          if (resultItem.id === itemId) {
            return { ...resultItem, isSaved: nextSaved };
          }
          return resultItem;
        });

        queryClient.setQueryData<SearchResponse>(searchQueryKey, {
          ...previousResponse,
          upcomingEvent: updatedUpcomingEvent,
          results: updatedResults,
        });
      }

      return { previousResponse };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousResponse) {
        queryClient.setQueryData<SearchResponse>(
          searchQueryKey,
          context.previousResponse,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.searchRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.artistRoot });
    },
  });

  function openArtistProfile(artistSlug: string) {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug: artistSlug },
    });
  }

  function handleCancelSearch() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  function handleClearQuery() {
    void triggerSelectionHaptic();
    setSearchQuery('');
  }

  function handleToggleFilter(filterKey: Exclude<SearchFilterKey, 'all'>) {
    void triggerSelectionHaptic();
    setActiveFilter((currentFilter) => {
      if (currentFilter === filterKey) {
        return 'all';
      }
      return filterKey;
    });
  }

  function handleToggleFollow(topArtist: TopArtistSummary) {
    void triggerLightHaptic();
    followArtistMutation.mutate({
      slug: topArtist.slug,
      nextFollowing: !topArtist.isFollowing,
    });
  }

  function handleToggleSave(itemId: string, currentlySaved: boolean) {
    void triggerLightHaptic();
    saveItemMutation.mutate({
      itemId,
      nextSaved: !currentlySaved,
    });
  }

  function handleOpenOverflowMenu(resultItem: SearchResultItem) {
    void triggerLightHaptic();
    const saveActionLabel = resultItem.isSaved
      ? 'Remove from Library'
      : 'Save to Library';

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: resultItem.title,
          message: resultItem.subtitle,
          options: [saveActionLabel, 'Go to Artist', 'Cancel'],
          cancelButtonIndex: 2,
          userInterfaceStyle: 'dark',
        },
        (buttonIndex) => {
          if (buttonIndex === 0) {
            handleToggleSave(resultItem.id, resultItem.isSaved);
          } else if (buttonIndex === 1) {
            openArtistProfile(resultItem.artistSlug);
          }
        },
      );
      return;
    }

    Alert.alert(resultItem.title, resultItem.subtitle, [
      {
        text: saveActionLabel,
        onPress: () => handleToggleSave(resultItem.id, resultItem.isSaved),
      },
      {
        text: 'Go to Artist',
        onPress: () => openArtistProfile(resultItem.artistSlug),
      },
      {
        text: 'Cancel',
        style: 'cancel',
      },
    ]);
  }

  const visibleFilters = searchResponse?.filters ?? cachedFilters;
  const shouldShowFilters = trimmedQuery.length > 0 && visibleFilters.length > 0;
  const isWaitingForResults =
    trimmedQuery.length > 0 && (isLoading || (isFetching && !searchResponse));
  const hasAnyMatches = Boolean(
    searchResponse &&
      (searchResponse.topArtist ||
        searchResponse.upcomingEvent ||
        (searchResponse.featuring &&
          searchResponse.featuring.items.length > 0) ||
        searchResponse.results.length > 0),
  );

  return (
    <View style={styles.screenContainer}>
      {/* Search header with input and filter chips */}
      <View
        style={[
          styles.headerContainer,
          { paddingTop: insets.top + spacing.sm },
        ]}
      >
        <View style={styles.inputRow}>
          <View style={styles.searchInputBox}>
            <TextInput
              testID="search-results-input"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus={initialQuery.trim().length === 0}
              placeholder="What do you want to listen to?"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Search music"
              style={styles.searchTextInput}
            />

            {searchQuery.length > 0 ? (
              <Pressable
                testID="search-clear-button"
                onPress={handleClearQuery}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={({ pressed }) => [
                  styles.clearButton,
                  pressed && styles.pressedControl,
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
            onPress={handleCancelSearch}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
            style={({ pressed }) => [
              styles.cancelButton,
              pressed && styles.pressedControl,
            ]}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>

        {shouldShowFilters ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.filterChipsContent}
          >
            {visibleFilters.map((filterChip) => {
              const isActive = activeFilter === filterChip.key;
              return (
                <Pressable
                  key={filterChip.key}
                  testID={`filter-chip-${filterChip.key}`}
                  onPress={() => handleToggleFilter(filterChip.key)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={filterChip.label}
                  accessibilityState={{ selected: isActive }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    isActive
                      ? styles.filterChipActive
                      : styles.filterChipInactive,
                    pressed && styles.pressedControl,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isActive
                        ? styles.filterChipTextActive
                        : styles.filterChipTextInactive,
                    ]}
                  >
                    {filterChip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Search body */}
      <View style={styles.bodyContainer}>
        {trimmedQuery.length === 0 ? (
          <SearchStateMessage
            title="Play what you love"
            subtitle="Search for artists, songs, albums, and playlists."
          />
        ) : isWaitingForResults ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
          </View>
        ) : isError && !searchResponse ? (
          <SearchStateMessage
            title="Unable to load search results."
            actionLabel="Retry"
            actionTestID="search-retry-button"
            onActionPress={() => {
              void refetch();
            }}
          />
        ) : !hasAnyMatches ? (
          <SearchStateMessage
            title={`No results found for "${trimmedQuery}"`}
            subtitle="Try another search term or clear the active filter."
          />
        ) : (
          <FlatList
            data={searchResponse?.results ?? []}
            keyExtractor={(resultItem) => resultItem.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.resultsListContent}
            ListHeaderComponent={
              <View>
                {searchResponse?.topArtist ? (
                  <TopArtistRow
                    topArtist={searchResponse.topArtist}
                    onPressArtist={() =>
                      openArtistProfile(searchResponse.topArtist!.slug)
                    }
                    onToggleFollow={() =>
                      handleToggleFollow(searchResponse.topArtist!)
                    }
                  />
                ) : null}

                {searchResponse?.upcomingEvent ? (
                  <UpcomingEventRow
                    upcomingEvent={searchResponse.upcomingEvent}
                    onToggleSave={() =>
                      handleToggleSave(
                        searchResponse.upcomingEvent!.id,
                        searchResponse.upcomingEvent!.isSaved,
                      )
                    }
                  />
                ) : null}

                {searchResponse?.featuring &&
                searchResponse.featuring.items.length > 0 ? (
                  <FeaturingCarousel
                    featuringSection={searchResponse.featuring}
                    onPressItem={openArtistProfile}
                  />
                ) : null}
              </View>
            }
            renderItem={({ item: resultItem }) => (
              <SearchResultRow
                resultItem={resultItem}
                onPressResult={() => openArtistProfile(resultItem.artistSlug)}
                onPressOverflow={() => handleOpenOverflowMenu(resultItem)}
                onToggleSave={() =>
                  handleToggleSave(resultItem.id, resultItem.isSaved)
                }
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

interface TopArtistRowProps {
  topArtist: TopArtistSummary;
  onPressArtist: () => void;
  onToggleFollow: () => void;
}

function TopArtistRow({
  topArtist,
  onPressArtist,
  onToggleFollow,
}: TopArtistRowProps) {
  return (
    <Pressable
      testID={`top-artist-${topArtist.slug}`}
      onPress={onPressArtist}
      accessibilityRole="button"
      accessibilityLabel={`${topArtist.name}, ${topArtist.subtitle}`}
      style={({ pressed }) => [
        styles.topArtistRow,
        pressed && styles.pressedRow,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[topArtist.imageKey]}
        style={styles.topArtistAvatar}
        contentFit="cover"
      />

      <View style={styles.rowTextColumn}>
        <View style={styles.artistNameRow}>
          <Text numberOfLines={1} style={styles.topArtistName}>
            {topArtist.name}
          </Text>

          {topArtist.verified ? (
            <SymbolView
              name="checkmark.seal.fill"
              size={16}
              tintColor={colors.verifiedBlue}
            />
          ) : null}
        </View>

        <Text numberOfLines={1} style={styles.rowSubtitle}>
          {topArtist.subtitle}
        </Text>
      </View>

      <Pressable
        testID="search-follow-button"
        onPress={(event) => {
          event.stopPropagation();
          onToggleFollow();
        }}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={
          topArtist.isFollowing
            ? `Unfollow ${topArtist.name}`
            : `Follow ${topArtist.name}`
        }
        accessibilityState={{ selected: topArtist.isFollowing }}
        style={({ pressed }) => [
          styles.followButton,
          topArtist.isFollowing
            ? styles.followButtonActive
            : styles.followButtonDefault,
          pressed && styles.pressedControl,
        ]}
      >
        <Text style={styles.followButtonText}>
          {topArtist.isFollowing ? 'Following' : 'Follow'}
        </Text>
      </Pressable>
    </Pressable>
  );
}

interface UpcomingEventRowProps {
  upcomingEvent: ArtistEventItem;
  onToggleSave: () => void;
}

function UpcomingEventRow({
  upcomingEvent,
  onToggleSave,
}: UpcomingEventRowProps) {
  return (
    <View style={styles.upcomingEventRow}>
      <View style={styles.calendarBadge}>
        <Text style={styles.calendarMonth}>{upcomingEvent.monthShort}</Text>
        <Text style={styles.calendarDay}>{upcomingEvent.dayOfMonth}</Text>
      </View>

      <View style={styles.rowTextColumn}>
        <Text numberOfLines={1} style={styles.rowTitle}>
          {upcomingEvent.title}
        </Text>
        <Text numberOfLines={1} style={styles.rowSubtitle}>
          {upcomingEvent.subtitle}
        </Text>
      </View>

      <Pressable
        testID={`save-toggle-${upcomingEvent.id}`}
        onPress={onToggleSave}
        hitSlop={11}
        accessibilityRole="button"
        accessibilityLabel={
          upcomingEvent.isSaved
            ? `Remove ${upcomingEvent.title} event from library`
            : `Save ${upcomingEvent.title} event to library`
        }
        accessibilityState={{ selected: upcomingEvent.isSaved }}
        style={({ pressed }) => [
          styles.iconActionButton,
          pressed && styles.pressedControl,
        ]}
      >
        <SymbolView
          name={upcomingEvent.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
          size={22}
          tintColor={
            upcomingEvent.isSaved ? colors.accent : colors.textSecondary
          }
        />
      </Pressable>
    </View>
  );
}

interface FeaturingCarouselProps {
  featuringSection: FeaturingSection;
  onPressItem: (artistSlug: string) => void;
}

function FeaturingCarousel({
  featuringSection,
  onPressItem,
}: FeaturingCarouselProps) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.featuringHeading}>
        {featuringSection.heading}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.featuringScrollContent}
      >
        {featuringSection.items.map((featuringItem) => (
          <Pressable
            key={featuringItem.id}
            testID={`featuring-card-${featuringItem.id}`}
            onPress={() => onPressItem(featuringItem.artistSlug)}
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
            <Text numberOfLines={2} style={styles.featuringCardTitle}>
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
  onPressResult: () => void;
  onPressOverflow: () => void;
  onToggleSave: () => void;
}

function SearchResultRow({
  resultItem,
  onPressResult,
  onPressOverflow,
  onToggleSave,
}: SearchResultRowProps) {
  const isProfile = resultItem.type === 'profile';

  return (
    <Pressable
      testID={`search-result-${resultItem.id}`}
      onPress={onPressResult}
      accessibilityRole="button"
      accessibilityLabel={`${resultItem.title}, ${resultItem.subtitle}`}
      style={({ pressed }) => [
        styles.resultRow,
        pressed && styles.pressedRow,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[resultItem.imageKey]}
        style={[
          styles.resultArtwork,
          isProfile ? styles.profileArtwork : styles.squareArtwork,
        ]}
        contentFit="cover"
      />

      <View style={styles.rowTextColumn}>
        <Text numberOfLines={1} style={styles.rowTitle}>
          {resultItem.title}
        </Text>
        <Text numberOfLines={1} style={styles.rowSubtitle}>
          {resultItem.subtitle}
        </Text>
      </View>

      <View style={styles.resultActionsRow}>
        {resultItem.hasOverflowMenu ? (
          <Pressable
            testID={`overflow-menu-${resultItem.id}`}
            onPress={(event) => {
              event.stopPropagation();
              onPressOverflow();
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${resultItem.title}`}
            style={({ pressed }) => [
              styles.iconActionButton,
              pressed && styles.pressedControl,
            ]}
          >
            <SymbolView
              name="ellipsis"
              size={18}
              tintColor={colors.textSecondary}
            />
          </Pressable>
        ) : null}

        <Pressable
          testID={`save-toggle-${resultItem.id}`}
          onPress={(event) => {
            event.stopPropagation();
            onToggleSave();
          }}
          hitSlop={11}
          accessibilityRole="button"
          accessibilityLabel={
            resultItem.isSaved
              ? `Remove ${resultItem.title} from library`
              : `Save ${resultItem.title} to library`
          }
          accessibilityState={{ selected: resultItem.isSaved }}
          style={({ pressed }) => [
            styles.iconActionButton,
            pressed && styles.pressedControl,
          ]}
        >
          <SymbolView
            name={resultItem.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
            size={22}
            tintColor={resultItem.isSaved ? colors.accent : colors.textSecondary}
          />
        </Pressable>
      </View>
    </Pressable>
  );
}

interface SearchStateMessageProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionTestID?: string;
  onActionPress?: () => void;
}

function SearchStateMessage({
  title,
  subtitle,
  actionLabel,
  actionTestID,
  onActionPress,
}: SearchStateMessageProps) {
  return (
    <View style={styles.stateMessageContainer}>
      <Text style={styles.stateMessageTitle}>{title}</Text>
      {subtitle ? (
        <Text style={styles.stateMessageSubtitle}>{subtitle}</Text>
      ) : null}
      {actionLabel && onActionPress ? (
        <Pressable
          testID={actionTestID}
          onPress={onActionPress}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.pressedControl,
          ]}
        >
          <Text style={styles.retryButtonText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

async function triggerLightHaptic() {
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore haptic failures on unsupported devices or test runners.
  }
}

async function triggerSelectionHaptic() {
  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore haptic failures on unsupported devices or test runners.
  }
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerContainer: {
    backgroundColor: colors.headerSurface,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  searchInputBox: {
    flex: 1,
    height: 36,
    backgroundColor: colors.inputSurface,
    borderRadius: 8,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  searchTextInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 0,
  },
  clearButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 36,
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  filterChipsContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  filterChip: {
    height: 32,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipInactive: {
    backgroundColor: colors.inputSurface,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  filterChipTextInactive: {
    color: colors.textPrimary,
  },
  filterChipTextActive: {
    color: colors.background,
  },
  bodyContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  resultsListContent: {
    paddingBottom: 108,
  },
  topArtistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 10,
    gap: spacing.md,
  },
  topArtistAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  rowTextColumn: {
    flex: 1,
    gap: 2,
  },
  artistNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  topArtistName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  rowSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '400',
  },
  followButton: {
    height: 32,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  followButtonDefault: {
    borderColor: colors.borderStrong,
  },
  followButtonActive: {
    borderColor: colors.accent,
  },
  followButtonText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  upcomingEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  calendarBadge: {
    width: 48,
    height: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
    backgroundColor: '#242126',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarMonth: {
    color: '#D0CDD3',
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 13,
  },
  calendarDay: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  featuringHeading: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
    paddingHorizontal: spacing.lg,
    marginTop: 14,
    marginBottom: spacing.md,
  },
  featuringScrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 14,
    gap: spacing.md,
  },
  featuringCard: {
    width: 126,
  },
  featuringArtwork: {
    width: 126,
    height: 126,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  featuringCardTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: spacing.sm,
    lineHeight: 17,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 7,
    gap: spacing.md,
  },
  resultArtwork: {
    width: 50,
    height: 50,
    borderCurve: 'continuous',
  },
  squareArtwork: {
    borderRadius: 4,
  },
  profileArtwork: {
    borderRadius: 25,
  },
  resultActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconActionButton: {
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 108,
  },
  stateMessageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 108,
    gap: spacing.sm,
  },
  stateMessageTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateMessageSubtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: spacing.md,
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.background,
    fontSize: 14,
    fontWeight: '700',
  },
  pressedRow: {
    backgroundColor: colors.surface,
  },
  pressedControl: {
    opacity: 0.72,
  },
});
