import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme/tokens';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

export function SearchHomeScreen() {
  const router = useRouter();
  const discoverQuery = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  function triggerLightHaptic() {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function openCameraSearchAlert() {
    triggerLightHaptic();
    Alert.alert('Camera Search', 'Scan a code or album cover to search.');
  }

  function openSearchResults() {
    triggerLightHaptic();
    router.push('/search/results');
  }

  function openFilteredSearch(searchQuery: string) {
    triggerLightHaptic();
    router.push({
      pathname: '/search/results',
      params: { q: searchQuery },
    });
  }

  if (discoverQuery.isPending) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.statusContainer} testID="search-home-loading">
          <ActivityIndicator color={colors.textPrimary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (discoverQuery.isError || !discoverQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.statusContainer} testID="search-home-error">
          <Text style={styles.errorTitle}>Unable to load Search</Text>
          <Text style={styles.errorMessage}>
            Check your connection and try again.
          </Text>
          <Pressable
            accessibilityLabel="Retry loading search home"
            accessibilityRole="button"
            onPress={() => {
              void discoverQuery.refetch();
            }}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressedSurface,
            ]}
            testID="search-home-retry"
          >
            <Text style={styles.retryButtonLabel}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const discoverData = discoverQuery.data;
  const startBrowsingRows = groupCategoryTileRows(discoverData.startBrowsing);
  const browseAllRows = groupCategoryTileRows(discoverData.browseAll);

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        testID="search-home-scroll"
      >
        {/* Top header with viewer avatar, title, and camera button */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeading}>
            <View
              accessibilityLabel={discoverData.viewer.displayName}
              style={[
                styles.viewerAvatar,
                { backgroundColor: discoverData.viewer.avatarBgColor },
              ]}
            >
              <Text style={styles.viewerAvatarInitial}>
                {discoverData.viewer.initial}
              </Text>
            </View>
            <Text accessibilityRole="header" style={styles.headerTitle}>
              Search
            </Text>
          </View>

          <Pressable
            accessibilityLabel="Search with camera"
            accessibilityRole="button"
            hitSlop={10}
            onPress={openCameraSearchAlert}
            style={({ pressed }) => [
              styles.cameraButton,
              pressed && styles.pressedSurface,
            ]}
            testID="search-home-camera-button"
          >
            <SymbolView
              name="camera"
              size={24}
              tintColor={colors.textPrimary}
            />
          </Pressable>
        </View>

        {/* Search entry bar */}
        <Pressable
          accessibilityLabel={discoverData.searchPlaceholder}
          accessibilityRole="button"
          onPress={openSearchResults}
          style={({ pressed }) => [
            styles.searchBarButton,
            pressed && styles.pressedSearchBar,
          ]}
          testID="search-home-bar"
        >
          <SymbolView
            name="magnifyingglass"
            size={21}
            tintColor={colors.background}
            weight="medium"
          />
          <Text numberOfLines={1} style={styles.searchBarPlaceholder}>
            {discoverData.searchPlaceholder}
          </Text>
        </Pressable>

        {/* Start browsing 2-column compact category grid */}
        <Text
          accessibilityRole="header"
          style={[styles.sectionHeading, styles.startBrowsingHeading]}
        >
          Start browsing
        </Text>
        <View style={styles.startBrowsingGrid}>
          {startBrowsingRows.map((tileRow, rowIndex) => (
            <View key={`start-row-${rowIndex}`} style={styles.categoryGridRow}>
              {tileRow.map((categoryTile) => (
                <StartBrowsingTileCard
                  key={categoryTile.id}
                  categoryTile={categoryTile}
                  onSelectCategory={openFilteredSearch}
                />
              ))}
              {tileRow.length === 1 ? <View style={styles.gridSpacer} /> : null}
            </View>
          ))}
        </View>

        {/* Discover something new 3-column portrait cards */}
        <Text
          accessibilityRole="header"
          style={[styles.sectionHeading, styles.standardSectionHeading]}
        >
          Discover something new
        </Text>
        <View style={styles.discoverCardsRow}>
          {discoverData.discoverSomethingNew.map((discoverCard) => (
            <DiscoverHighlightCard
              key={discoverCard.id}
              discoverCard={discoverCard}
              onSelectDiscoverCard={openFilteredSearch}
            />
          ))}
        </View>

        {/* Browse all 2-column tall category grid */}
        <Text
          accessibilityRole="header"
          style={[styles.sectionHeading, styles.standardSectionHeading]}
        >
          Browse all
        </Text>
        <View style={styles.browseAllGrid}>
          {browseAllRows.map((tileRow, rowIndex) => (
            <View key={`browse-row-${rowIndex}`} style={styles.categoryGridRow}>
              {tileRow.map((categoryTile) => (
                <BrowseAllTileCard
                  key={categoryTile.id}
                  categoryTile={categoryTile}
                  onSelectCategory={openFilteredSearch}
                />
              ))}
              {tileRow.length === 1 ? <View style={styles.gridSpacer} /> : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface CategoryTileCardProps {
  categoryTile: BrowseCategoryTile;
  onSelectCategory: (searchQuery: string) => void;
}

function StartBrowsingTileCard({
  categoryTile,
  onSelectCategory,
}: CategoryTileCardProps) {
  return (
    <Pressable
      accessibilityLabel={categoryTile.title}
      accessibilityRole="button"
      onPress={() => {
        onSelectCategory(categoryTile.query);
      }}
      style={({ pressed }) => [
        styles.startBrowsingTile,
        { backgroundColor: categoryTile.backgroundColor },
        pressed && styles.pressedSurface,
      ]}
      testID={`start-browsing-tile-${categoryTile.id}`}
    >
      <Text numberOfLines={2} style={styles.startBrowsingTileTitle}>
        {categoryTile.title}
      </Text>
      <Image
        contentFit="cover"
        source={IMAGE_ASSETS[categoryTile.imageKey]}
        style={styles.startBrowsingArtwork}
      />
    </Pressable>
  );
}

function BrowseAllTileCard({
  categoryTile,
  onSelectCategory,
}: CategoryTileCardProps) {
  return (
    <Pressable
      accessibilityLabel={categoryTile.title}
      accessibilityRole="button"
      onPress={() => {
        onSelectCategory(categoryTile.query);
      }}
      style={({ pressed }) => [
        styles.browseAllTile,
        { backgroundColor: categoryTile.backgroundColor },
        pressed && styles.pressedSurface,
      ]}
      testID={`browse-all-tile-${categoryTile.id}`}
    >
      <Text numberOfLines={2} style={styles.browseAllTileTitle}>
        {categoryTile.title}
      </Text>
      <Image
        contentFit="cover"
        source={IMAGE_ASSETS[categoryTile.imageKey]}
        style={styles.browseAllArtwork}
      />
    </Pressable>
  );
}

interface DiscoverHighlightCardProps {
  discoverCard: DiscoverCard;
  onSelectDiscoverCard: (searchQuery: string) => void;
}

function DiscoverHighlightCard({
  discoverCard,
  onSelectDiscoverCard,
}: DiscoverHighlightCardProps) {
  return (
    <Pressable
      accessibilityLabel={discoverCard.title}
      accessibilityRole="button"
      onPress={() => {
        onSelectDiscoverCard(discoverCard.query);
      }}
      style={({ pressed }) => [
        styles.discoverCard,
        pressed && styles.pressedSurface,
      ]}
      testID={`discover-card-${discoverCard.id}`}
    >
      <Image
        contentFit="cover"
        source={IMAGE_ASSETS[discoverCard.imageKey]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.72)']}
        style={styles.discoverCardGradient}
      />
      <Text numberOfLines={2} style={styles.discoverCardLabel}>
        {discoverCard.title}
      </Text>
    </Pressable>
  );
}

function groupCategoryTileRows(
  categoryTiles: BrowseCategoryTile[],
): BrowseCategoryTile[][] {
  const categoryTileRows: BrowseCategoryTile[][] = [];

  for (let idx = 0; idx < categoryTiles.length; idx += 2) {
    categoryTileRows.push(categoryTiles.slice(idx, idx + 2));
  }

  return categoryTileRows;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 108,
  },
  statusContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  errorTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorMessage: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    minHeight: 44,
    minWidth: 120,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonLabel: {
    color: colors.artistBackground,
    fontSize: 15,
    fontWeight: '700',
  },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  viewerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerAvatarInitial: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '700',
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  cameraButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  searchBarButton: {
    marginHorizontal: 16,
    height: 48,
    backgroundColor: colors.textPrimary,
    borderRadius: 8,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },
  pressedSearchBar: {
    opacity: 0.9,
  },
  searchBarPlaceholder: {
    flex: 1,
    color: '#1E1B20',
    fontSize: 16,
    fontWeight: '500',
  },
  sectionHeading: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  startBrowsingHeading: {
    marginTop: 22,
  },
  standardSectionHeading: {
    marginTop: 24,
  },
  startBrowsingGrid: {
    paddingHorizontal: 16,
    gap: 12,
  },
  browseAllGrid: {
    paddingHorizontal: 16,
    gap: 14,
  },
  categoryGridRow: {
    flexDirection: 'row',
    gap: 14,
  },
  gridSpacer: {
    flex: 1,
  },
  startBrowsingTile: {
    flex: 1,
    height: 66,
    borderRadius: 6,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  startBrowsingTileTitle: {
    paddingTop: 10,
    paddingLeft: 10,
    paddingRight: 56,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  startBrowsingArtwork: {
    width: 56,
    height: 56,
    borderRadius: 4,
    position: 'absolute',
    right: -8,
    bottom: -6,
    transform: [{ rotate: '25deg' }],
  },
  discoverCardsRow: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 10,
  },
  discoverCard: {
    flex: 1,
    height: 196,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
  },
  discoverCardGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 64,
  },
  discoverCardLabel: {
    paddingHorizontal: 8,
    paddingBottom: 10,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  browseAllTile: {
    flex: 1,
    height: 96,
    borderRadius: 6,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  browseAllTileTitle: {
    paddingTop: 10,
    paddingLeft: 10,
    paddingRight: 54,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
  },
  browseAllArtwork: {
    width: 64,
    height: 64,
    borderRadius: 4,
    position: 'absolute',
    right: -8,
    bottom: -6,
    transform: [{ rotate: '25deg' }],
  },
  pressedSurface: {
    opacity: 0.82,
  },
});
