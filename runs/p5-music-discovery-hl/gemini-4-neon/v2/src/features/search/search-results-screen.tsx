import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SearchFeaturingCarousel } from '@/features/search/search-featuring-carousel';
import { SearchResultRow } from '@/features/search/search-result-row';
import { SearchTopArtistRow } from '@/features/search/search-top-artist-row';
import { SearchUpcomingEventRow } from '@/features/search/search-upcoming-event-row';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import {
  useCatalogSearchQuery,
  useToggleArtistFollowMutation,
  useToggleSavedItemMutation,
} from '@/lib/queries/music-queries';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

export interface SearchResultsScreenProps {
  initialQuery?: string;
}

export function SearchResultsScreen({
  initialQuery = '',
}: SearchResultsScreenProps) {
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');

  const {
    data: searchPayload,
    isPending,
    error,
    refetch,
  } = useCatalogSearchQuery(searchText, activeFilter);

  const followMutation = useToggleArtistFollowMutation();
  const saveMutation = useToggleSavedItemMutation();

  const trimmedQuery = searchText.trim();
  const shouldAutoFocus = initialQuery.trim().length === 0;
  const visibleFilters = searchPayload?.filters ?? [];

  const hasHeaderContent = Boolean(
    searchPayload?.topArtist ||
      searchPayload?.upcomingEvent ||
      searchPayload?.featuring,
  );
  const resultItems = searchPayload?.results ?? [];
  const hasAnyMatches = hasHeaderContent || resultItems.length > 0;

  function openArtistProfile(slug: string) {
    router.push({
      pathname: '/search/artist/[slug]',
      params: { slug },
    });
  }

  function handleCancelPress() {
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/search');
  }

  function handleClearPress() {
    triggerSelectionHaptic();
    setSearchText('');
  }

  function handleToggleFilter(filterKey: Exclude<SearchFilterKey, 'all'>) {
    triggerSelectionHaptic();
    setActiveFilter((currentFilter) =>
      currentFilter === filterKey ? 'all' : filterKey,
    );
  }

  function renderListHeader() {
    if (!searchPayload || !hasHeaderContent) {
      return null;
    }

    return (
      <View style={styles.listHeader}>
        <View style={styles.pinnedSection}>
          {searchPayload.topArtist ? (
            <SearchTopArtistRow
              artist={searchPayload.topArtist}
              isFollowPending={followMutation.isPending}
              onOpenArtist={openArtistProfile}
              onToggleFollow={(slug) => {
                followMutation.mutate({ slug });
              }}
            />
          ) : null}

          {searchPayload.upcomingEvent ? (
            <SearchUpcomingEventRow
              upcomingEvent={searchPayload.upcomingEvent}
              isSavePending={saveMutation.isPending}
              onToggleSave={(eventId) => {
                saveMutation.mutate({ itemId: eventId });
              }}
            />
          ) : null}
        </View>

        {searchPayload.featuring ? (
          <SearchFeaturingCarousel
            featuring={searchPayload.featuring}
            onOpenArtist={openArtistProfile}
          />
        ) : null}
      </View>
    );
  }

  function renderListEmpty() {
    if (isPending) {
      return (
        <View style={styles.statusContainer} testID="search-loading-indicator">
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.statusContainer} testID="search-error-state">
          <Text style={styles.statusTitle}>Something went wrong</Text>
          <Text style={styles.statusBody}>
            Unable to load search results right now.
          </Text>
          <PressableScale
            testID="search-retry-button"
            accessibilityRole="button"
            accessibilityLabel="Retry search"
            onPress={() => {
              void refetch();
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryLabel}>Try again</Text>
          </PressableScale>
        </View>
      );
    }

    if (trimmedQuery.length === 0) {
      return (
        <View style={styles.statusContainer} testID="search-prompt-state">
          <Text style={styles.statusTitle}>Play what you love</Text>
          <Text style={styles.statusBody}>
            Search for artists, songs, albums, or playlists.
          </Text>
        </View>
      );
    }

    if (!hasAnyMatches) {
      return (
        <View style={styles.statusContainer} testID="search-empty-state">
          <Text style={styles.statusTitle}>
            No results found for &ldquo;{trimmedQuery}&rdquo;
          </Text>
          <Text style={styles.statusBody}>
            Try checking the spelling or switching filters.
          </Text>
        </View>
      );
    }

    return null;
  }

  return (
    <View style={styles.container}>
      {/* Sticky charcoal search header and filter chips */}
      <View
        style={[
          styles.headerSurface,
          { paddingTop: Math.max(insets.top, 12) + 6 },
        ]}
      >
        <View style={styles.searchRow}>
          <View style={styles.inputBox}>
            <TextInput
              testID="search-query-input"
              accessibilityLabel="Search catalog"
              value={searchText}
              onChangeText={setSearchText}
              placeholder="What do you want to listen to?"
              placeholderTextColor={colors.textSecondary}
              autoFocus={shouldAutoFocus}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              selectionColor={colors.accent}
              style={styles.textInput}
            />

            {searchText.length > 0 ? (
              <PressableScale
                testID="search-clear-button"
                accessibilityRole="button"
                accessibilityLabel="Clear search query"
                onPress={handleClearPress}
                style={styles.clearButton}
                activeScale={0.9}
              >
                <SymbolView
                  name="xmark"
                  tintColor={colors.textSecondary}
                  size={16}
                  weight="medium"
                />
              </PressableScale>
            ) : null}
          </View>

          <PressableScale
            testID="search-cancel-button"
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
            onPress={handleCancelPress}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </PressableScale>
        </View>

        {visibleFilters.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContent}
            keyboardShouldPersistTaps="handled"
          >
            {visibleFilters.map((filterOption) => {
              const isSelected = activeFilter === filterOption.key;

              return (
                <PressableScale
                  key={filterOption.key}
                  testID={`filter-chip-${filterOption.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${filterOption.label}`}
                  accessibilityState={{ selected: isSelected }}
                  hitSlop={6}
                  onPress={() => {
                    handleToggleFilter(filterOption.key);
                  }}
                  style={[
                    styles.filterChip,
                    isSelected && styles.filterChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextSelected,
                    ]}
                  >
                    {filterOption.label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Live results list */}
      <FlatList
        data={error ? [] : resultItems}
        keyExtractor={(catalogRow) => catalogRow.id}
        ListHeaderComponent={error ? undefined : renderListHeader}
        ListEmptyComponent={renderListEmpty}
        renderItem={({ item: catalogRow }) => (
          <SearchResultRow
            result={catalogRow}
            isSavePending={saveMutation.isPending}
            onToggleSave={(itemId) => {
              saveMutation.mutate({ itemId });
            }}
            onOpenArtist={openArtistProfile}
          />
        )}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerSurface: {
    backgroundColor: colors.searchHeaderBackground,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenHorizontalPadding,
    gap: spacing.md,
  },
  inputBox: {
    flex: 1,
    minHeight: 36,
    backgroundColor: colors.searchInputBackground,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '400',
    color: colors.textPrimary,
    paddingVertical: 7,
  },
  clearButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '400',
    color: colors.textPrimary,
  },
  chipsContent: {
    paddingHorizontal: layout.screenHorizontalPadding,
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: 32,
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.filterChipBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipSelected: {
    backgroundColor: colors.accent,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  filterChipTextSelected: {
    color: colors.background,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: spacing.xs,
    paddingBottom: layout.tabBarClearance,
    flexGrow: 1,
  },
  listHeader: {
    paddingTop: spacing.xs,
  },
  pinnedSection: {
    paddingLeft: layout.screenHorizontalPadding,
    paddingRight: spacing.xs,
  },
  statusContainer: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  statusTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  statusBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.background,
  },
});
