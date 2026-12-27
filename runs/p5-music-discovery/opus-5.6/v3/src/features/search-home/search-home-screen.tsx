import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { LineIcon } from '@/components/ui/line-icon';
import {
  QueryErrorMessage,
  QueryLoadingIndicator,
} from '@/components/ui/query-status';
import { useTabBarHeight } from '@/components/ui/tab-bar-metrics';
import { useDiscover } from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionSheet } from '@/lib/native/action-sheet';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  BrowseCategoryTile,
  DiscoverCard,
  DiscoverPayload,
  ViewerProfile,
} from '@/types/music';

export function SearchHomeScreen() {
  const { data: discover, isFetching, refetch } = useDiscover();
  const tabBarHeight = useTabBarHeight();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        paddingTop: spacing.lg,
        paddingBottom: tabBarHeight,
      }}
    >
      {discover ? (
        <SearchHomeContent discover={discover} />
      ) : isFetching ? (
        <QueryLoadingIndicator label="Loading search home" />
      ) : (
        <QueryErrorMessage
          title="Couldn't load search home"
          onRetry={() => void refetch()}
        />
      )}
    </ScrollView>
  );
}

function SearchHomeContent({ discover }: { discover: DiscoverPayload }) {
  return (
    <>
      <SearchHomeHeader viewer={discover.viewer} />

      <SearchBarButton placeholder={discover.searchPlaceholder} />

      <SectionHeading title="Start browsing" />
      <BrowseCategoryGrid
        categories={discover.startBrowsing}
        tileVariant="compact"
      />

      <SectionHeading title="Discover something new" />
      <DiscoverCarousel cards={discover.discoverSomethingNew} />

      <SectionHeading title="Browse all" />
      <BrowseCategoryGrid categories={discover.browseAll} tileVariant="tall" />
    </>
  );
}

function SearchHomeHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <View style={styles.header}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${viewer.displayName}'s profile picture`}
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
      >
        <Text style={styles.avatarInitial}>{viewer.initial}</Text>
      </View>

      <Text accessibilityRole="header" style={styles.screenTitle}>
        Search
      </Text>

      <HapticPressable
        accessibilityLabel="Search with camera"
        onPress={showCameraSheet}
        style={styles.cameraButton}
      >
        <LineIcon name="camera" color={colors.textPrimary} />
      </HapticPressable>
    </View>
  );
}

function SearchBarButton({ placeholder }: { placeholder: string }) {
  return (
    <HapticPressable
      accessibilityLabel={placeholder}
      onPress={() => router.push('/search/results')}
      style={styles.searchBar}
    >
      <LineIcon name="search" color={colors.onLight} />
      <Text style={styles.searchPlaceholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <Text accessibilityRole="header" style={styles.sectionHeading}>
      {title}
    </Text>
  );
}

type BrowseTileVariant = 'compact' | 'tall';

interface BrowseCategoryGridProps {
  categories: BrowseCategoryTile[];
  tileVariant: BrowseTileVariant;
}

function BrowseCategoryGrid({
  categories,
  tileVariant,
}: BrowseCategoryGridProps) {
  const { width: windowWidth } = useWindowDimensions();
  const tileWidth = (windowWidth - 2 * spacing.lg - BROWSE_GRID_GAP) / 2;
  const { minHeight, artBottom } = BROWSE_TILE_METRICS[tileVariant];

  return (
    <View style={styles.browseGrid}>
      {categories.map((category) => (
        <HapticPressable
          key={category.id}
          accessibilityLabel={category.title}
          onPress={() => openSearchResults(category.query)}
          style={[
            styles.browseTile,
            {
              width: tileWidth,
              minHeight,
              backgroundColor: category.backgroundColor,
            },
          ]}
        >
          <Image
            source={IMAGE_ASSETS[category.imageKey]}
            style={[styles.browseTileArt, { bottom: artBottom }]}
          />
          <Text style={styles.browseTileTitle}>{category.title}</Text>
        </HapticPressable>
      ))}
    </View>
  );
}

function DiscoverCarousel({ cards }: { cards: DiscoverCard[] }) {
  return (
    <FlatList
      horizontal
      data={cards}
      keyExtractor={(card) => card.id}
      showsHorizontalScrollIndicator={false}
      style={styles.discoverList}
      contentContainerStyle={styles.discoverListContent}
      renderItem={({ item: card }) => (
        <HapticPressable
          accessibilityLabel={card.title}
          onPress={() => openSearchResults(card.query)}
          style={styles.discoverCard}
        >
          {/* The artwork already includes the dark bottom gradient. */}
          <Image
            source={IMAGE_ASSETS[card.imageKey]}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.discoverCardTitle}>{card.title}</Text>
        </HapticPressable>
      )}
    />
  );
}

function openSearchResults(query: string): void {
  router.push({ pathname: '/search/results', params: { q: query } });
}

function showCameraSheet(): void {
  showActionSheet({
    title: 'Search with camera',
    message: 'Camera search is not available yet.',
    actions: [],
  });
}

const BROWSE_GRID_GAP = spacing.lg;

const BROWSE_TILE_METRICS: Record<
  BrowseTileVariant,
  { minHeight: number; artBottom: number }
> = {
  compact: { minHeight: 64, artBottom: -6 },
  tall: { minHeight: 106, artBottom: 8 },
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 32,
    marginHorizontal: spacing.lg,
  },
  avatar: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  avatarInitial: {
    color: colors.onLight,
    fontSize: 18,
  },
  screenTitle: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
    letterSpacing: -1.2,
  },
  cameraButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -6,
    marginRight: -2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 48,
    marginTop: spacing.xl,
    marginHorizontal: spacing.lg,
    paddingHorizontal: 15,
    paddingVertical: spacing.sm,
    backgroundColor: colors.searchBar,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  searchPlaceholder: {
    ...typography.rowTitle,
    flex: 1,
    color: colors.onLight,
    letterSpacing: 0,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    marginTop: 16,
    marginBottom: 16,
    marginHorizontal: spacing.lg,
    color: colors.textPrimary,
    letterSpacing: -0.15,
    lineHeight: 24,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: BROWSE_GRID_GAP,
    marginHorizontal: spacing.lg,
  },
  browseTile: {
    padding: spacing.sm,
    overflow: 'hidden',
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  browseTileTitle: {
    ...typography.tileTitle,
    // Keeps long titles clear of the artwork.
    maxWidth: 118,
    color: colors.textPrimary,
    letterSpacing: -0.3,
    lineHeight: 22,
  },
  browseTileArt: {
    position: 'absolute',
    right: -25.5,
    width: 70,
    height: 70,
    borderRadius: 4,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
  },
  discoverList: {
    marginTop: 4,
  },
  discoverListContent: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  discoverCard: {
    width: 110,
    minHeight: 191,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    overflow: 'hidden',
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  discoverCardTitle: {
    ...typography.bodyStrong,
    color: colors.textPrimary,
    letterSpacing: -0.4,
    lineHeight: 16,
  },
});
