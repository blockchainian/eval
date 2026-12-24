import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchDiscover } from '@/lib/api/client';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { musicQueryKeys } from '@/lib/queries/music-queries';
import { colors, radius, spacing, typography } from '@/theme';
import { TAB_BAR_CONTENT_OFFSET } from '@/theme/tokens';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';
import { BrowseCategoryCard } from './browse-category-card';
import { DiscoverVerticalCard } from './discover-vertical-card';

function chunkIntoPairs<T>(items: T[]): [T, T | null][] {
  const pairs: [T, T | null][] = [];

  for (let index = 0; index < items.length; index += 2) {
    pairs.push([items[index], items[index + 1] ?? null]);
  }

  return pairs;
}

export function SearchHomeScreen() {
  const insets = useSafeAreaInsets();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.discover,
    queryFn: fetchDiscover,
  });

  const handleOpenSearchResults = () => {
    triggerSelectionHaptic();
    router.push('/search/results');
  };

  const handleOpenCameraSearch = () => {
    triggerSelectionHaptic();
    Alert.alert(
      'Camera Search',
      'Scan a code or take a photo to find music.',
      [{ text: 'OK' }],
    );
  };

  const handleSelectBrowseTile = (tile: BrowseCategoryTile) => {
    router.push({
      pathname: '/search/results',
      params: { q: tile.query },
    });
  };

  const handleSelectDiscoverCard = (card: DiscoverCard) => {
    router.push({
      pathname: '/search/results',
      params: { q: card.query },
    });
  };

  const handleRetryDiscover = () => {
    triggerSelectionHaptic();
    void refetch();
  };

  if (isLoading) {
    return (
      <View
        style={[
          styles.screen,
          styles.centeredState,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom + TAB_BAR_CONTENT_OFFSET,
          },
        ]}
      >
        <ActivityIndicator
          testID="search-home-loading"
          size="large"
          color={colors.accent}
          accessibilityLabel="Loading discover feed"
        />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View
        style={[
          styles.screen,
          styles.centeredState,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom + TAB_BAR_CONTENT_OFFSET,
          },
        ]}
      >
        <Text style={styles.errorTitle}>Couldn&apos;t load Search</Text>
        <Text style={styles.errorMessage}>
          Check your connection and try again.
        </Text>
        <Pressable
          testID="search-home-retry-button"
          accessibilityRole="button"
          accessibilityLabel="Retry loading search"
          onPress={handleRetryDiscover}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.retryButtonPressed,
          ]}
        >
          <Text style={styles.retryButtonLabel}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const startBrowsingRows = chunkIntoPairs(data.startBrowsing);
  const browseAllRows = chunkIntoPairs(data.browseAll);

  return (
    <View style={styles.screen}>
      <ScrollView
        testID="search-home-scroll-view"
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: insets.bottom + TAB_BAR_CONTENT_OFFSET,
          },
        ]}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeading}>
            <View
              testID="viewer-avatar"
              accessible
              accessibilityLabel={`${data.viewer.displayName} profile`}
              style={[
                styles.avatarCircle,
                { backgroundColor: data.viewer.avatarBgColor },
              ]}
            >
              <Text style={styles.avatarInitial}>{data.viewer.initial}</Text>
            </View>

            <Text accessibilityRole="header" style={styles.screenTitle}>
              Search
            </Text>
          </View>

          <Pressable
            testID="camera-search-button"
            accessibilityRole="button"
            accessibilityLabel="Camera search"
            hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}
            onPress={handleOpenCameraSearch}
            style={({ pressed }) => [
              styles.cameraButton,
              pressed && styles.pressedControl,
            ]}
          >
            <SymbolView
              name="camera"
              tintColor={colors.textPrimary}
              style={styles.cameraIcon}
            />
          </Pressable>
        </View>

        {/* Search entry bar */}
        <Pressable
          testID="search-entry-bar"
          accessibilityRole="search"
          accessibilityLabel={data.searchPlaceholder}
          accessibilityHint="Opens search input"
          onPress={handleOpenSearchResults}
          style={({ pressed }) => [
            styles.searchEntryBar,
            pressed && styles.searchEntryBarPressed,
          ]}
        >
          <SymbolView
            name="magnifyingglass"
            tintColor={colors.background}
            size={20}
          />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {data.searchPlaceholder}
          </Text>
        </Pressable>

        {/* Start browsing */}
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>
            Start browsing
          </Text>

          <View style={styles.startBrowsingGrid}>
            {startBrowsingRows.map(([leftTile, rightTile]) => (
              <View key={leftTile.id} style={styles.gridRow}>
                <BrowseCategoryCard
                  tile={leftTile}
                  variant="compact"
                  onPress={handleSelectBrowseTile}
                />
                {rightTile ? (
                  <BrowseCategoryCard
                    tile={rightTile}
                    variant="compact"
                    onPress={handleSelectBrowseTile}
                  />
                ) : (
                  <View style={styles.gridSpacer} />
                )}
              </View>
            ))}
          </View>
        </View>

        {/* Discover something new */}
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>
            Discover something new
          </Text>

          <View style={styles.discoverRow}>
            {data.discoverSomethingNew.map((card) => (
              <DiscoverVerticalCard
                key={card.id}
                card={card}
                onPress={handleSelectDiscoverCard}
              />
            ))}
          </View>
        </View>

        {/* Browse all */}
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>
            Browse all
          </Text>

          <View style={styles.browseAllGrid}>
            {browseAllRows.map(([leftTile, rightTile]) => (
              <View key={leftTile.id} style={styles.gridRow}>
                <BrowseCategoryCard
                  tile={leftTile}
                  variant="tall"
                  onPress={handleSelectBrowseTile}
                />
                {rightTile ? (
                  <BrowseCategoryCard
                    tile={rightTile}
                    variant="tall"
                    onPress={handleSelectBrowseTile}
                  />
                ) : (
                  <View style={styles.gridSpacer} />
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centeredState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  errorTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonPressed: {
    opacity: 0.82,
  },
  retryButtonLabel: {
    ...typography.body,
    fontWeight: '700',
    color: colors.black,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  topBarLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarCircle: {
    width: 33,
    height: 33,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    color: colors.black,
  },
  screenTitle: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: 24,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraIcon: {
    width: 24,
    height: 20,
  },
  pressedControl: {
    opacity: 0.72,
  },
  searchEntryBar: {
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: 10,
    marginBottom: spacing.xxl,
  },
  searchEntryBarPressed: {
    opacity: 0.9,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '500',
    color: colors.background,
  },
  section: {
    marginBottom: spacing.xxl,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  startBrowsingGrid: {
    gap: 14,
  },
  browseAllGrid: {
    gap: 15,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 15,
  },
  gridSpacer: {
    flex: 1,
  },
  discoverRow: {
    flexDirection: 'row',
    gap: 16,
  },
});
