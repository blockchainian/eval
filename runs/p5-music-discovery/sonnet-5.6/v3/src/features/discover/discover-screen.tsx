import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type ViewStyle,
} from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

export function DiscoverScreen() {
  const tabBarHeight = useTabBarHeight();
  const {
    data: discoverFeed,
    error: discoverError,
    refetch: refetchDiscover,
  } = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight }]}
      contentInsetAdjustmentBehavior="automatic"
    >
      {/* Header */}
      <View style={styles.header}>
        {discoverFeed ? (
          <View
            style={[
              styles.avatar,
              { backgroundColor: discoverFeed.viewer.avatarBgColor },
            ]}
          >
            <Text style={styles.avatarInitial}>
              {discoverFeed.viewer.initial}
            </Text>
          </View>
        ) : null}
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Search
        </Text>
        <FeedbackPressable
          accessibilityLabel="Scan a code with the camera"
          onPress={showCameraAlert}
          style={styles.cameraButton}
        >
          <SymbolView name="camera" tintColor={colors.textPrimary} size={26} />
        </FeedbackPressable>
      </View>

      {discoverFeed ? (
        <>
          {/* Search bar */}
          <FeedbackPressable
            accessibilityRole="search"
            accessibilityLabel={discoverFeed.searchPlaceholder}
            onPress={() => router.push('/search/results')}
            style={styles.searchBar}
          >
            <SymbolView
              name="magnifyingglass"
              tintColor={colors.background}
              size={23}
              weight="medium"
            />
            <Text style={styles.searchPlaceholder}>
              {discoverFeed.searchPlaceholder}
            </Text>
          </FeedbackPressable>

          {/* Start browsing */}
          <SectionTitle title="Start browsing" />
          <CategoryTileGrid
            categoryTiles={discoverFeed.startBrowsing}
            tileStyle={styles.compactTile}
            artworkStyle={styles.compactArtwork}
          />

          {/* Discover something new */}
          <SectionTitle title="Discover something new" />
          <View style={styles.discoverRow}>
            {discoverFeed.discoverSomethingNew.map((card) => (
              <DiscoverVideoCard key={card.id} card={card} />
            ))}
          </View>

          {/* Browse all */}
          <SectionTitle title="Browse all" />
          <CategoryTileGrid
            categoryTiles={discoverFeed.browseAll}
            tileStyle={styles.tallTile}
            artworkStyle={styles.tallArtwork}
          />
        </>
      ) : discoverError ? (
        <View style={styles.errorState}>
          <Text style={styles.errorText}>{discoverError.message}</Text>
          <FeedbackPressable
            onPress={() => void refetchDiscover()}
            style={styles.retryButton}
          >
            <Text style={styles.errorText}>Try again</Text>
          </FeedbackPressable>
        </View>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
    </ScrollView>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <Text accessibilityRole="header" style={styles.sectionTitle}>
      {title}
    </Text>
  );
}

function CategoryTileGrid({
  categoryTiles,
  tileStyle,
  artworkStyle,
}: {
  categoryTiles: BrowseCategoryTile[];
  tileStyle: ViewStyle;
  artworkStyle: ImageStyle;
}) {
  return (
    <View style={styles.tileGrid}>
      {categoryTiles.map((tile) => (
        <FeedbackPressable
          key={tile.id}
          accessibilityLabel={tile.title}
          onPress={() => openSearchResults(tile.query)}
          style={[
            styles.tile,
            tileStyle,
            { backgroundColor: tile.backgroundColor },
          ]}
        >
          <Image
            source={IMAGE_ASSETS[tile.imageKey]}
            style={[styles.tileArtwork, artworkStyle]}
            contentFit="cover"
          />
          <Text style={styles.tileTitle}>{tile.title}</Text>
        </FeedbackPressable>
      ))}
    </View>
  );
}

function DiscoverVideoCard({ card }: { card: DiscoverCard }) {
  return (
    <FeedbackPressable
      accessibilityLabel={card.title}
      onPress={() => openSearchResults(card.query)}
      style={styles.discoverCard}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <Text style={styles.discoverTitle}>{card.title}</Text>
    </FeedbackPressable>
  );
}

function openSearchResults(searchQuery: string) {
  router.push({ pathname: '/search/results', params: { q: searchQuery } });
}

function showCameraAlert() {
  Alert.alert('Scan code', 'Point your camera at a code to play it.');
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: colors.background,
    fontSize: 16,
  },
  screenTitle: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 48,
    marginTop: spacing.md,
    paddingHorizontal: 17,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
  },
  searchPlaceholder: {
    flex: 1,
    color: colors.background,
    fontSize: 15.5,
    fontWeight: '500',
  },
  sectionTitle: {
    ...typography.sectionTitle,
    fontSize: 19,
    color: colors.textPrimary,
    marginTop: spacing.lg + 2,
    marginBottom: spacing.lg,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.lg,
  },
  tile: {
    // Two columns with a 16pt gutter at the 393pt reference width.
    width: '47.8%',
    overflow: 'hidden',
    padding: spacing.sm,
    paddingTop: 10,
    borderRadius: 5,
    borderCurve: 'continuous',
  },
  compactTile: {
    minHeight: 64,
  },
  tallTile: {
    minHeight: 106,
  },
  tileArtwork: {
    position: 'absolute',
    borderRadius: 3,
    transform: [{ rotate: '25deg' }],
  },
  compactArtwork: {
    width: 56,
    height: 56,
    right: -8,
    top: 9,
  },
  tallArtwork: {
    width: 66,
    height: 66,
    right: -20,
    top: 30,
  },
  tileTitle: {
    maxWidth: '74%',
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  discoverRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  discoverCard: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: spacing.sm,
    borderCurve: 'continuous',
  },
  discoverTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  errorState: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxl,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
});
