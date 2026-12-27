import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDiscoverQuery } from '@/lib/api/queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  showNativeActionSheet,
  triggerSelectionHaptic,
} from '@/lib/ui/native-actions';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

export function DiscoverScreen() {
  const { data, isLoading, isError, refetch } = useDiscoverQuery();

  const handleOpenSearch = () => {
    triggerSelectionHaptic();
    router.push('/search/results');
  };

  const handleOpenQuery = (query: string) => {
    triggerSelectionHaptic();
    router.push({
      pathname: '/search/results',
      params: { q: query },
    });
  };

  const handleOpenCamera = () => {
    triggerSelectionHaptic();
    showNativeActionSheet(
      'Scan Code',
      [
        {
          label: 'Scan Music Code',
          onPress: () => {
            Alert.alert(
              'Camera Unavailable',
              'Point your camera at a music code on a physical iOS device to scan.',
            );
          },
        },
        {
          label: 'Select from Photos',
          onPress: () => {
            Alert.alert(
              'Photos',
              'Choose an image with a music code to open it.',
            );
          },
        },
      ],
      'Use your camera to scan a music code.',
    );
  };

  if (isLoading && !data) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centeredState}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>Unable to load Search</Text>
          <Text style={styles.errorSubtitle}>
            Check your connection and try again.
          </Text>
          <Pressable
            onPress={() => {
              void refetch();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading Search"
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <Text style={styles.retryButtonLabel}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Top bar: viewer avatar, Search title, camera icon */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View
              accessibilityRole="image"
              accessibilityLabel={`${data.viewer.displayName} profile avatar`}
              style={[
                styles.viewerAvatar,
                { backgroundColor: data.viewer.avatarBgColor },
              ]}
            >
              <Text style={styles.viewerAvatarInitial}>
                {data.viewer.initial}
              </Text>
            </View>
            <Text style={styles.screenTitle} accessibilityRole="header">
              Search
            </Text>
          </View>

          <Pressable
            testID="discover-camera-button"
            onPress={handleOpenCamera}
            accessibilityRole="button"
            accessibilityLabel="Scan with camera"
            style={({ pressed }) => [
              styles.cameraButton,
              pressed && styles.pressedOpacity,
            ]}
          >
            <SymbolView
              name="camera"
              tintColor={colors.textPrimary}
              size={24}
            />
          </Pressable>
        </View>

        {/* White search entry bar */}
        <Pressable
          testID="discover-search-bar"
          onPress={handleOpenSearch}
          accessibilityRole="search"
          accessibilityLabel={data.searchPlaceholder}
          style={({ pressed }) => [
            styles.searchBar,
            pressed && styles.searchBarPressed,
          ]}
        >
          <SymbolView
            name="magnifyingglass"
            tintColor={colors.textOnLight}
            size={20}
            weight="medium"
          />
          <Text style={styles.searchBarPlaceholder} numberOfLines={1}>
            {data.searchPlaceholder}
          </Text>
        </Pressable>

        {/* Start browsing 2x2 grid */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Start browsing
        </Text>
        <View style={styles.browseGrid}>
          {data.startBrowsing.map((tile) => (
            <CategoryTile
              key={tile.id}
              tile={tile}
              tileHeight={64}
              artworkSize={62}
              onPress={() => handleOpenQuery(tile.query)}
            />
          ))}
        </View>

        {/* Discover something new 3-column vertical cards */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Discover something new
        </Text>
        <View style={styles.discoverRow}>
          {data.discoverSomethingNew.map((card) => (
            <DiscoverFeatureCard
              key={card.id}
              card={card}
              onPress={() => handleOpenQuery(card.query)}
            />
          ))}
        </View>

        {/* Browse all 2-column taller tiles */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Browse all
        </Text>
        <View style={styles.browseGrid}>
          {data.browseAll.map((tile) => (
            <CategoryTile
              key={tile.id}
              tile={tile}
              tileHeight={98}
              artworkSize={76}
              onPress={() => handleOpenQuery(tile.query)}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface CategoryTileProps {
  tile: BrowseCategoryTile;
  tileHeight: number;
  artworkSize: number;
  onPress: () => void;
}

function CategoryTile({
  tile,
  tileHeight,
  artworkSize,
  onPress,
}: CategoryTileProps) {
  return (
    <Pressable
      testID={`browse-tile-${tile.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${tile.title}`}
      style={({ pressed }) => [
        styles.categoryTile,
        {
          height: tileHeight,
          backgroundColor: tile.backgroundColor,
        },
        pressed && styles.cardPressed,
      ]}
    >
      <Text style={styles.categoryTileTitle} numberOfLines={2}>
        {tile.title}
      </Text>
      <Image
        source={IMAGE_ASSETS[tile.imageKey]}
        contentFit="cover"
        style={[
          styles.categoryTileArtwork,
          {
            width: artworkSize,
            height: artworkSize,
          },
        ]}
      />
    </Pressable>
  );
}

interface DiscoverFeatureCardProps {
  card: DiscoverCard;
  onPress: () => void;
}

function DiscoverFeatureCard({ card, onPress }: DiscoverFeatureCardProps) {
  return (
    <Pressable
      testID={`discover-card-${card.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Discover ${card.title}`}
      style={({ pressed }) => [
        styles.discoverCard,
        pressed && styles.cardPressed,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.78)']}
        locations={[0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.discoverCardTitle} numberOfLines={2}>
        {card.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: layout.tabBarClearance,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  errorTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  errorSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonLabel: {
    color: colors.textOnLight,
    fontSize: 14,
    fontWeight: '700',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  viewerAvatar: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerAvatarInitial: {
    color: '#0B120E',
    fontSize: 15,
    fontWeight: '700',
  },
  screenTitle: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    height: 48,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: spacing.xl,
  },
  searchBarPressed: {
    opacity: 0.9,
  },
  searchBarPlaceholder: {
    flex: 1,
    color: colors.textOnLight,
    fontSize: 15,
    fontWeight: '500',
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.lg,
    marginBottom: spacing.xxl,
  },
  categoryTile: {
    width: '47.8%',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingTop: 10,
    paddingLeft: 12,
  },
  categoryTileTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    maxWidth: '68%',
    lineHeight: 19,
  },
  categoryTileArtwork: {
    position: 'absolute',
    right: -8,
    bottom: -6,
    borderRadius: radius.xs,
    transform: [{ rotate: '24deg' }],
  },
  discoverRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: spacing.xxl,
  },
  discoverCard: {
    flex: 1,
    height: 194,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 10,
    backgroundColor: colors.surface,
  },
  discoverCardTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
