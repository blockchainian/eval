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
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrowseCategoryGrid } from '@/features/search-home/browse-category-grid';
import { DiscoverCardRow } from '@/features/search-home/discover-card-row';
import { fetchDiscover } from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/query-keys';
import { triggerLightHaptic } from '@/lib/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

export function SearchHomeScreen() {
  const {
    data: discoverFeed,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: musicQueryKeys.discover,
    queryFn: fetchDiscover,
  });

  const handleOpenCameraSearch = () => {
    triggerLightHaptic();
    Alert.alert(
      'Camera Search',
      'Point your camera at a music code to scan and listen.',
      [{ text: 'OK' }],
    );
  };

  const handleOpenSearchResults = () => {
    triggerLightHaptic();
    router.push('/search/results');
  };

  const handleSelectBrowseTile = (tile: BrowseCategoryTile) => {
    triggerLightHaptic();
    router.push({
      pathname: '/search/results',
      params: { q: tile.query },
    });
  };

  const handleSelectDiscoverCard = (card: DiscoverCard) => {
    triggerLightHaptic();
    router.push({
      pathname: '/search/results',
      params: { q: card.query },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {isLoading ? (
        <View style={styles.centeredState}>
          <ActivityIndicator
            size="large"
            color={colors.accent}
            accessibilityLabel="Loading discover feed"
          />
        </View>
      ) : isError || !discoverFeed ? (
        <View style={styles.centeredState}>
          <Text style={styles.errorHeading}>Unable to load Search</Text>
          <Text style={styles.errorMessage}>
            Check your connection and try again.
          </Text>
          <Pressable
            testID="search-home-retry-button"
            accessibilityRole="button"
            accessibilityLabel="Retry loading search"
            onPress={() => {
              triggerLightHaptic();
              void refetch();
            }}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryButtonPressed,
            ]}
          >
            <Text style={styles.retryButtonLabel}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={styles.headerIdentity}>
              <View
                style={[
                  styles.viewerAvatar,
                  { backgroundColor: discoverFeed.viewer.avatarBgColor },
                ]}
              >
                <Text style={styles.viewerAvatarInitial}>
                  {discoverFeed.viewer.initial}
                </Text>
              </View>
              <Text style={styles.headerTitle}>Search</Text>
            </View>

            <Pressable
              testID="search-home-camera-button"
              accessibilityRole="button"
              accessibilityLabel="Search with camera"
              onPress={handleOpenCameraSearch}
              style={({ pressed }) => [
                styles.cameraButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <SymbolView
                name="camera"
                tintColor={colors.white}
                size={24}
              />
            </Pressable>
          </View>

          {/* Search Bar */}
          <Pressable
            testID="search-home-search-bar"
            accessibilityRole="button"
            accessibilityLabel={discoverFeed.searchPlaceholder}
            onPress={handleOpenSearchResults}
            style={({ pressed }) => [
              styles.searchBar,
              pressed && styles.searchBarPressed,
            ]}
          >
            <SymbolView
              name="magnifyingglass"
              tintColor={colors.textDark}
              size={20}
              weight="medium"
            />
            <Text style={styles.searchBarPlaceholder} numberOfLines={1}>
              {discoverFeed.searchPlaceholder}
            </Text>
          </Pressable>

          {/* Start browsing */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Start browsing</Text>
            <BrowseCategoryGrid
              tiles={discoverFeed.startBrowsing}
              tileHeight={64}
              artworkSize={66}
              titleFontSize={15}
              onSelectTile={handleSelectBrowseTile}
            />
          </View>

          {/* Discover something new */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Discover something new</Text>
            <DiscoverCardRow
              cards={discoverFeed.discoverSomethingNew}
              onSelectCard={handleSelectDiscoverCard}
            />
          </View>

          {/* Browse all */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Browse all</Text>
            <BrowseCategoryGrid
              tiles={discoverFeed.browseAll}
              tileHeight={104}
              artworkSize={78}
              titleFontSize={16}
              onSelectTile={handleSelectBrowseTile}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  errorHeading: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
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
    minWidth: 112,
    paddingHorizontal: spacing.xl,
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
    color: colors.textDark,
    fontSize: 15,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 110,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  headerIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  viewerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerAvatarInitial: {
    color: colors.textDark,
    fontSize: 16,
    fontWeight: '700',
  },
  headerTitle: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.72,
  },
  searchBar: {
    backgroundColor: colors.white,
    minHeight: 46,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchBarPressed: {
    opacity: 0.9,
  },
  searchBarPlaceholder: {
    flex: 1,
    color: colors.textDark,
    fontSize: 16,
    fontWeight: '500',
  },
  section: {
    marginTop: 22,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 14,
  },
});
