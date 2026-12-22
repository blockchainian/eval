import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/ui/pressable-scale';
import { BrowseCategoryTile } from '@/features/discover/browse-category-tile';
import { DiscoverStoryCard } from '@/features/discover/discover-story-card';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { presentInfoAlert } from '@/lib/feedback/native-menu';
import { useDiscoverQuery } from '@/lib/queries/music-queries';
import { colors, layout, radius, spacing, typography } from '@/theme';

export function SearchDiscoverScreen() {
  const {
    data: discoverFeed,
    isLoading,
    error,
    refetch,
  } = useDiscoverQuery();

  function openSearchResults(query?: string) {
    if (query && query.trim().length > 0) {
      router.push({
        pathname: '/search/results',
        params: { q: query },
      });
      return;
    }

    router.push('/search/results');
  }

  function handleCameraPress() {
    triggerSelectionHaptic();
    presentInfoAlert(
      'Scan Code',
      'Point your camera at a music code to jump straight to an artist, album, or playlist.',
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar with viewer avatar, title, and camera button */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View
              testID="viewer-avatar"
              accessible
              accessibilityLabel={
                discoverFeed
                  ? `${discoverFeed.viewer.displayName} profile`
                  : 'Profile'
              }
              style={[
                styles.avatarCircle,
                {
                  backgroundColor:
                    discoverFeed?.viewer.avatarBgColor ?? colors.accent,
                },
              ]}
            >
              <Text style={styles.avatarInitial}>
                {discoverFeed?.viewer.initial ?? ''}
              </Text>
            </View>

            <Text style={styles.screenTitle} accessibilityRole="header">
              Search
            </Text>
          </View>

          <PressableScale
            testID="search-camera-button"
            accessibilityRole="button"
            accessibilityLabel="Scan with camera"
            onPress={handleCameraPress}
            style={styles.cameraButton}
            activeScale={0.9}
          >
            <SymbolView
              name="camera"
              tintColor={colors.textPrimary}
              size={24}
            />
          </PressableScale>
        </View>

        {isLoading ? (
          <View style={styles.statusContainer}>
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        ) : error || !discoverFeed ? (
          <View style={styles.statusContainer}>
            <Text style={styles.errorTitle}>Unable to load Search</Text>
            <Text style={styles.errorBody}>
              Check your connection to the local music catalog and try again.
            </Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Retry loading search"
              onPress={() => {
                void refetch();
              }}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonLabel}>Try again</Text>
            </PressableScale>
          </View>
        ) : (
          <>
            {/* Search bar entry point */}
            <PressableScale
              testID="discover-search-bar"
              accessibilityRole="search"
              accessibilityLabel={discoverFeed.searchPlaceholder}
              onPress={() => {
                triggerSelectionHaptic();
                openSearchResults();
              }}
              style={styles.searchBar}
            >
              <SymbolView
                name="magnifyingglass"
                tintColor={colors.searchBarText}
                size={21}
                weight="medium"
              />
              <Text style={styles.searchPlaceholder} numberOfLines={1}>
                {discoverFeed.searchPlaceholder}
              </Text>
            </PressableScale>

            {/* Start browsing 2x2 grid */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Start browsing
              </Text>
              <View style={styles.tileGrid}>
                {discoverFeed.startBrowsing.map((tile) => (
                  <BrowseCategoryTile
                    key={tile.id}
                    testID={`browse-tile-${tile.id}`}
                    tile={tile}
                    tileHeight={64}
                    artworkSize={56}
                    onSelectTile={openSearchResults}
                  />
                ))}
              </View>
            </View>

            {/* Discover something new 3-card row */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Discover something new
              </Text>
              <View style={styles.discoverRow}>
                {discoverFeed.discoverSomethingNew.map((card) => (
                  <DiscoverStoryCard
                    key={card.id}
                    testID={`discover-card-${card.id}`}
                    card={card}
                    onSelectCard={openSearchResults}
                  />
                ))}
              </View>
            </View>

            {/* Browse all 2-column grid */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Browse all
              </Text>
              <View style={styles.tileGrid}>
                {discoverFeed.browseAll.map((tile) => (
                  <BrowseCategoryTile
                    key={tile.id}
                    testID={`browse-all-tile-${tile.id}`}
                    tile={tile}
                    tileHeight={98}
                    artworkSize={72}
                    onSelectTile={openSearchResults}
                  />
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenHorizontalPadding,
    paddingBottom: layout.tabBarClearance,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.background,
  },
  screenTitle: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  searchBar: {
    minHeight: 48,
    backgroundColor: colors.searchBarBackground,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: colors.searchBarText,
  },
  section: {
    marginTop: 22,
    gap: 14,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  discoverRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statusContainer: {
    paddingVertical: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  errorTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  errorBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.xs,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.background,
  },
});
