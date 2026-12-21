import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowButton } from '@/components/ui/follow-button';
import { OverflowButton } from '@/components/ui/overflow-button';
import { PillButton } from '@/components/ui/pill-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import {
  useSearchQuery,
  useToggleFollowMutation,
  useToggleSaveMutation,
} from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { presentNativeActionSheet } from '@/lib/ui/action-sheet';
import { colors, radius } from '@/theme';
import type {
  SearchFilterKey,
  SearchFilterOption,
  SearchResultItem,
} from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery?: string;
}

export function SearchResultsScreen({
  initialQuery = '',
}: SearchResultsScreenProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const [cachedFilters, setCachedFilters] = useState<SearchFilterOption[]>([]);

  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setQuery(initialQuery);
    setActiveFilter('all');
  }

  const trimmedQuery = query.trim();
  const { data, isLoading, error, refetch } = useSearchQuery(
    query,
    activeFilter,
  );

  if (
    data?.filters &&
    data.filters.length > 0 &&
    data.filters !== cachedFilters
  ) {
    setCachedFilters(data.filters);
  }

  const filters = data?.filters ?? cachedFilters;
  const followSlug = data?.topArtist?.slug ?? 'laufey';
  const followMutation = useToggleFollowMutation(followSlug);
  const saveMutation = useToggleSaveMutation();

  const navigateToArtist = useCallback((slug: string) => {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug },
    });
  }, []);

  const handleCancel = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }, []);

  const handleClearQuery = useCallback(() => {
    setQuery('');
  }, []);

  const handleToggleFilter = useCallback(
    (key: Exclude<SearchFilterKey, 'all'>) => {
      setActiveFilter((prev) => (prev === key ? 'all' : key));
    },
    [],
  );

  const openItemMenu = useCallback(
    (item: SearchResultItem) => {
      presentNativeActionSheet(item.title, [
        {
          label: item.isSaved ? 'Remove from Library' : 'Save to Library',
          onPress: () => {
            saveMutation.mutate({ itemId: item.id });
          },
        },
        {
          label: 'Go to Artist',
          onPress: () => {
            navigateToArtist(item.artistSlug);
          },
        },
      ]);
    },
    [navigateToArtist, saveMutation],
  );

  const renderResultItem = useCallback(
    ({ item }: { item: SearchResultItem }) => {
      return (
        <View style={styles.resultRow}>
          <PressableScale
            onPress={() => {
              navigateToArtist(item.artistSlug);
            }}
            haptic="light"
            scaleTo={0.99}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
            style={styles.rowMainPressable}
          >
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={[
                styles.resultArtwork,
                item.type === 'profile'
                  ? styles.profileArtwork
                  : styles.squareArtwork,
              ]}
              contentFit="cover"
            />
            <View style={styles.resultTextColumn}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.rowSubtitle} numberOfLines={1}>
                {item.subtitle}
              </Text>
            </View>
          </PressableScale>

          <View style={styles.rowRightControls}>
            {item.hasOverflowMenu ? (
              <OverflowButton
                accessibilityLabel={`More options for ${item.title}`}
                onPress={() => {
                  openItemMenu(item);
                }}
              />
            ) : null}
            <SaveToggleButton
              isSaved={item.isSaved}
              itemTitle={item.title}
              onPress={() => {
                saveMutation.mutate({ itemId: item.id });
              }}
            />
          </View>
        </View>
      );
    },
    [navigateToArtist, openItemMenu, saveMutation],
  );

  const hasAnyResults = Boolean(
    data &&
      (data.topArtist ||
        data.upcomingEvent ||
        (data.featuring && data.featuring.items.length > 0) ||
        data.results.length > 0),
  );

  const renderListHeader = () => {
    if (!data) {
      return undefined;
    }

    const { topArtist, upcomingEvent, featuring } = data;

    return (
      <View>
        {topArtist ? (
          <View style={styles.topArtistRow}>
            <PressableScale
              onPress={() => {
                navigateToArtist(topArtist.slug);
              }}
              haptic="light"
              scaleTo={0.99}
              accessibilityRole="button"
              accessibilityLabel={`${topArtist.name}, ${topArtist.subtitle}`}
              style={styles.rowMainPressable}
            >
              <Image
                source={IMAGE_ASSETS[topArtist.imageKey]}
                style={styles.artistAvatar}
                contentFit="cover"
              />
              <View style={styles.artistTextColumn}>
                <View style={styles.artistNameRow}>
                  <Text style={styles.artistName} numberOfLines={1}>
                    {topArtist.name}
                  </Text>
                  {topArtist.verified ? (
                    <SymbolView
                      name="checkmark.seal.fill"
                      size={14}
                      tintColor={colors.verifiedBlue}
                      fallback={<Text style={styles.verifiedFallback}>✓</Text>}
                    />
                  ) : null}
                </View>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {topArtist.subtitle}
                </Text>
              </View>
            </PressableScale>

            <FollowButton
              isFollowing={topArtist.isFollowing}
              artistName={topArtist.name}
              height={34}
              borderColor={colors.borderFollow}
              onPress={() => {
                followMutation.mutate(undefined);
              }}
            />
          </View>
        ) : null}

        {upcomingEvent ? (
          <View style={styles.eventRow}>
            <View style={styles.eventDateBox}>
              <Text style={styles.eventMonth}>{upcomingEvent.monthShort}</Text>
              <Text style={styles.eventDay}>{upcomingEvent.dayOfMonth}</Text>
            </View>
            <View style={styles.eventTextColumn}>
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
              onPress={() => {
                saveMutation.mutate({ itemId: upcomingEvent.id });
              }}
            />
          </View>
        ) : null}

        {featuring && featuring.items.length > 0 ? (
          <View>
            <Text style={styles.featuringHeading}>{featuring.heading}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.featuringContent}
            >
              {featuring.items.map((item) => (
                <PressableScale
                  key={item.id}
                  onPress={() => {
                    navigateToArtist(item.artistSlug);
                  }}
                  haptic="light"
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  style={styles.featuringCard}
                >
                  <Image
                    source={IMAGE_ASSETS[item.imageKey]}
                    style={styles.featuringImage}
                    contentFit="cover"
                  />
                  <Text style={styles.featuringTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                </PressableScale>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
          },
        ]}
      >
        <View style={styles.searchRow}>
          <View style={styles.searchInputContainer}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus={initialQuery.trim().length === 0}
              placeholder="What do you want to listen to?"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={colors.accent}
              style={styles.searchInput}
              accessibilityLabel="Search catalog"
            />
            {query.length > 0 ? (
              <PressableScale
                onPress={handleClearQuery}
                haptic="light"
                hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearButton}
              >
                <SymbolView
                  name="xmark"
                  size={15}
                  weight="medium"
                  tintColor={colors.textSecondary}
                  fallback={<Text style={styles.clearFallback}>×</Text>}
                />
              </PressableScale>
            ) : null}
          </View>

          <PressableScale
            onPress={handleCancel}
            haptic="light"
            hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
            style={styles.cancelButton}
          >
            <Text style={styles.cancelLabel}>Cancel</Text>
          </PressableScale>
        </View>

        {filters.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipsContent}
          >
            {filters.map((chip) => {
              const isActive = activeFilter === chip.key;

              return (
                <PressableScale
                  key={chip.key}
                  onPress={() => {
                    handleToggleFilter(chip.key);
                  }}
                  haptic="selection"
                  hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  style={[
                    styles.chip,
                    isActive ? styles.chipActive : styles.chipInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipLabel,
                      isActive
                        ? styles.chipLabelActive
                        : styles.chipLabelInactive,
                    ]}
                  >
                    {chip.label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {trimmedQuery.length === 0 ? (
        <View style={styles.stateContainer}>
          <Text style={styles.stateTitle}>
            Search for songs, artists, albums, or playlists
          </Text>
        </View>
      ) : isLoading && !data ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator
            color={colors.accent}
            size="large"
            accessibilityLabel="Loading search results"
          />
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <Text style={styles.stateTitle}>Unable to load search results.</Text>
          <View style={styles.retryWrapper}>
            <PillButton
              label="Retry"
              onPress={() => {
                void refetch();
              }}
            />
          </View>
        </View>
      ) : data && !hasAnyResults ? (
        <View style={styles.stateContainer}>
          <Text style={styles.stateTitle}>
            No results found for &ldquo;{trimmedQuery}&rdquo;
          </Text>
          <Text style={styles.stateSubtitle}>
            Check the spelling or try a different search.
          </Text>
        </View>
      ) : (
        <FlatList
          data={data?.results ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderResultItem}
          ListHeaderComponent={renderListHeader()}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 110 },
          ]}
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
  header: {
    backgroundColor: colors.headerElevated,
    paddingBottom: 8,
  },
  searchRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInputContainer: {
    flex: 1,
    height: 32,
    backgroundColor: colors.searchInputBg,
    borderRadius: 7,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.white,
    fontSize: 15,
    paddingVertical: 0,
  },
  clearButton: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFallback: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 18,
  },
  cancelButton: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelLabel: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '400',
  },
  chipsContent: {
    paddingHorizontal: 16,
    gap: 8,
    paddingTop: 16,
  },
  chip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderCurve: 'continuous',
    justifyContent: 'center',
  },
  chipInactive: {
    backgroundColor: colors.chipBackground,
  },
  chipActive: {
    backgroundColor: colors.accent,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  chipLabelInactive: {
    color: colors.textPrimary,
  },
  chipLabelActive: {
    color: colors.black,
  },
  listContent: {
    paddingTop: 8,
  },
  topArtistRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowMainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  artistAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  artistTextColumn: {
    marginLeft: 13,
    flex: 1,
    paddingRight: 12,
  },
  artistNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  artistName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
    flexShrink: 1,
  },
  verifiedFallback: {
    color: colors.verifiedBlue,
    fontSize: 13,
    fontWeight: '700',
  },
  eventRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventDateBox: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.eventDateBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMonth: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  eventDay: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    lineHeight: 20,
  },
  eventTextColumn: {
    marginLeft: 13,
    flex: 1,
    paddingRight: 12,
  },
  featuringHeading: {
    marginTop: 13,
    marginBottom: 11,
    paddingHorizontal: 16,
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  featuringContent: {
    paddingHorizontal: 16,
    gap: 14,
    paddingBottom: 11,
  },
  featuringCard: {
    width: 114,
  },
  featuringImage: {
    width: 114,
    height: 114,
    borderRadius: radius.xs,
  },
  featuringTitle: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    color: colors.white,
    lineHeight: 17,
  },
  resultRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultArtwork: {
    width: 48,
    height: 48,
  },
  squareArtwork: {
    borderRadius: radius.xs,
  },
  profileArtwork: {
    borderRadius: 24,
  },
  resultTextColumn: {
    marginLeft: 13,
    flex: 1,
    paddingRight: 8,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.white,
  },
  rowSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  rowRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  stateSubtitle: {
    marginTop: 8,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryWrapper: {
    marginTop: 16,
  },
});
