import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PillButton } from '@/components/ui/pill-button';
import { useDiscoverQuery } from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
} from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

const HORIZONTAL_PADDING = spacing.lg;
const GRID_GAP = 14;

export function SearchHomeScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const { data: discoverFeed, isLoading, error, refetch } = useDiscoverQuery();

  const categoryTileWidth = Math.floor(
    (windowWidth - HORIZONTAL_PADDING * 2 - GRID_GAP) / 2,
  );

  function handleCameraPress(): void {
    triggerImpactHaptic();
    Alert.alert(
      'Scan Spotify Code',
      'Point your camera at a code to open a song, artist, or playlist.',
    );
  }

  function handleSearchBarPress(): void {
    triggerSelectionHaptic();
    router.push('/search/results');
  }

  function handleQueryNavigation(searchQuery: string): void {
    triggerSelectionHaptic();
    router.push({
      pathname: '/search/results',
      params: { q: searchQuery },
    });
  }

  function handleRetryDiscover(): void {
    triggerSelectionHaptic();
    void refetch();
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.screenContainer} edges={['top']}>
        <View style={styles.statusContainer}>
          <ActivityIndicator
            testID="search-home-loading"
            size="large"
            color={colors.accent}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !discoverFeed) {
    return (
      <SafeAreaView style={styles.screenContainer} edges={['top']}>
        <View style={styles.statusContainer}>
          <Text style={styles.errorTitle}>Unable to load Search</Text>
          <Text style={styles.errorMessage}>
            Check your connection and try again.
          </Text>
          <PillButton
            testID="search-home-retry-button"
            label="Try again"
            onPress={handleRetryDiscover}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screenContainer} edges={['top']}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerIdentityGroup}>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${discoverFeed.viewer.displayName} avatar`}
              style={[
                styles.viewerAvatar,
                { backgroundColor: discoverFeed.viewer.avatarBgColor },
              ]}
            >
              <Text style={styles.viewerAvatarInitial}>
                {discoverFeed.viewer.initial}
              </Text>
            </View>
            <Text accessibilityRole="header" style={styles.screenTitle}>
              Search
            </Text>
          </View>

          <Pressable
            testID="search-home-camera-button"
            accessibilityRole="button"
            accessibilityLabel="Scan Spotify Code"
            hitSlop={10}
            onPress={handleCameraPress}
            style={({ pressed }) => [
              styles.cameraButton,
              pressed && styles.pressedControl,
            ]}
          >
            <SymbolView
              name="camera"
              tintColor={colors.textPrimary}
              size={24}
            />
          </Pressable>
        </View>

        <Pressable
          testID="search-home-bar"
          accessibilityRole="search"
          accessibilityLabel={discoverFeed.searchPlaceholder}
          onPress={handleSearchBarPress}
          style={({ pressed }) => [
            styles.searchBar,
            pressed && styles.pressedControl,
          ]}
        >
          <SymbolView
            name="magnifyingglass"
            tintColor={colors.textOnLight}
            size={20}
            weight="semibold"
          />
          <Text numberOfLines={1} style={styles.searchBarPlaceholder}>
            {discoverFeed.searchPlaceholder}
          </Text>
        </Pressable>

        <Text accessibilityRole="header" style={styles.startBrowsingHeading}>
          Start browsing
        </Text>
        <View style={styles.twoColumnGrid}>
          {discoverFeed.startBrowsing.map((categoryTile) => (
            <BrowseCategoryTileCard
              key={categoryTile.id}
              categoryTile={categoryTile}
              tileWidth={categoryTileWidth}
              variant="compact"
              testID={`browse-tile-${categoryTile.id}`}
              onSelectCategory={handleQueryNavigation}
            />
          ))}
        </View>

        <Text accessibilityRole="header" style={styles.discoverHeading}>
          Discover something new
        </Text>
        <View style={styles.discoverCardRow}>
          {discoverFeed.discoverSomethingNew.map((discoverCard) => (
            <DiscoverFeatureCard
              key={discoverCard.id}
              discoverCard={discoverCard}
              onSelectCard={handleQueryNavigation}
            />
          ))}
        </View>

        <Text accessibilityRole="header" style={styles.browseAllHeading}>
          Browse all
        </Text>
        <View style={styles.twoColumnGrid}>
          {discoverFeed.browseAll.map((categoryTile) => (
            <BrowseCategoryTileCard
              key={categoryTile.id}
              categoryTile={categoryTile}
              tileWidth={categoryTileWidth}
              variant="tall"
              testID={`browse-all-tile-${categoryTile.id}`}
              onSelectCategory={handleQueryNavigation}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface BrowseCategoryTileCardProps {
  categoryTile: BrowseCategoryTile;
  tileWidth: number;
  variant: 'compact' | 'tall';
  testID: string;
  onSelectCategory: (searchQuery: string) => void;
}

function BrowseCategoryTileCard({
  categoryTile,
  tileWidth,
  variant,
  testID,
  onSelectCategory,
}: BrowseCategoryTileCardProps) {
  const isCompactVariant = variant === 'compact';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={categoryTile.title}
      onPress={() => {
        onSelectCategory(categoryTile.query);
      }}
      style={({ pressed }) => [
        styles.categoryTileBase,
        isCompactVariant ? styles.compactCategoryTile : styles.tallCategoryTile,
        {
          width: tileWidth,
          backgroundColor: categoryTile.backgroundColor,
        },
        pressed && styles.pressedControl,
      ]}
    >
      <Text
        numberOfLines={2}
        style={
          isCompactVariant
            ? styles.compactCategoryTitle
            : styles.tallCategoryTitle
        }
      >
        {categoryTile.title}
      </Text>

      <Image
        source={IMAGE_ASSETS[categoryTile.imageKey]}
        contentFit="cover"
        style={
          isCompactVariant
            ? styles.compactCategoryArtwork
            : styles.tallCategoryArtwork
        }
      />
    </Pressable>
  );
}

interface DiscoverFeatureCardProps {
  discoverCard: DiscoverCard;
  onSelectCard: (searchQuery: string) => void;
}

function DiscoverFeatureCard({
  discoverCard,
  onSelectCard,
}: DiscoverFeatureCardProps) {
  return (
    <Pressable
      testID={`discover-card-${discoverCard.id}`}
      accessibilityRole="button"
      accessibilityLabel={discoverCard.title}
      onPress={() => {
        onSelectCard(discoverCard.query);
      }}
      style={({ pressed }) => [
        styles.discoverCard,
        pressed && styles.pressedControl,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[discoverCard.imageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.75)']}
        style={styles.discoverCardGradient}
      />

      <Text numberOfLines={2} style={styles.discoverCardTitle}>
        {discoverCard.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  statusContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  errorTitle: {
    ...typography.subSectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingBottom: 112,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: 18,
  },
  headerIdentityGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  viewerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerAvatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textOnLight,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  cameraButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    height: 48,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  searchBarPlaceholder: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: colors.textOnLight,
  },
  startBrowsingHeading: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 14,
  },
  discoverHeading: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 22,
    marginBottom: 14,
  },
  browseAllHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xl,
    marginBottom: 14,
  },
  twoColumnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  categoryTileBase: {
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  compactCategoryTile: {
    height: 66,
  },
  tallCategoryTile: {
    height: 104,
  },
  compactCategoryTitle: {
    paddingTop: 10,
    paddingLeft: 10,
    maxWidth: '64%',
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tallCategoryTitle: {
    paddingTop: 12,
    paddingLeft: 12,
    maxWidth: '78%',
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  compactCategoryArtwork: {
    width: 56,
    height: 56,
    borderRadius: radius.xs,
    position: 'absolute',
    right: -6,
    bottom: -6,
    transform: [{ rotate: '22deg' }],
  },
  tallCategoryArtwork: {
    width: 68,
    height: 68,
    borderRadius: radius.xs,
    position: 'absolute',
    right: -8,
    bottom: -6,
    transform: [{ rotate: '22deg' }],
  },
  discoverCardRow: {
    flexDirection: 'row',
    gap: GRID_GAP,
  },
  discoverCard: {
    flex: 1,
    height: 192,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  discoverCardGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 76,
  },
  discoverCardTitle: {
    padding: 10,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pressedControl: {
    opacity: 0.82,
  },
});
