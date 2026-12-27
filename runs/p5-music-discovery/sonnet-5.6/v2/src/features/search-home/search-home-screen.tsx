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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

export function SearchHomeScreen() {
  const tabBarHeight = useTabBarHeight();
  const discoverQuery = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });
  const discoverFeed = discoverQuery.data;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + spacing.lg },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          {discoverFeed ? (
            <View
              style={[
                styles.avatar,
                { backgroundColor: discoverFeed.viewer.avatarBgColor },
              ]}
              accessible
              accessibilityLabel={discoverFeed.viewer.displayName}
            >
              <Text style={styles.avatarInitial}>
                {discoverFeed.viewer.initial}
              </Text>
            </View>
          ) : null}
          <Text style={styles.screenTitle} accessibilityRole="header">
            Search
          </Text>
          <PressableFeedback
            accessibilityLabel="Open camera"
            hitSlop={8}
            onPress={openCameraNotice}
            style={styles.cameraButton}
          >
            <SymbolView name="camera" tintColor={colors.textPrimary} size={28} />
          </PressableFeedback>
        </View>

        {discoverQuery.isPending ? (
          <ActivityIndicator color={colors.accent} />
        ) : null}
        {discoverQuery.isError ? (
          <Text style={styles.errorMessage}>
            Unable to load discover feed from mock API.
          </Text>
        ) : null}

        {discoverFeed ? (
          <>
            <PressableFeedback
              accessibilityRole="search"
              accessibilityLabel={discoverFeed.searchPlaceholder}
              onPress={() => {
                router.push('/search/results');
              }}
              style={styles.searchBar}
            >
              <SymbolView
                name="magnifyingglass"
                tintColor={colors.background}
                size={24}
              />
              <Text style={styles.searchPlaceholder}>
                {discoverFeed.searchPlaceholder}
              </Text>
            </PressableFeedback>

            {/* Start browsing */}
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Start browsing
            </Text>
            <View style={styles.categoryGrid}>
              {discoverFeed.startBrowsing.map((categoryTile) => (
                <CategoryTileCard
                  key={categoryTile.id}
                  categoryTile={categoryTile}
                />
              ))}
            </View>

            {/* Discover */}
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Discover something new
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.discoverRail}
              contentContainerStyle={styles.discoverRailContent}
            >
              {discoverFeed.discoverSomethingNew.map((discoverCard) => (
                <DiscoverVideoCard
                  key={discoverCard.id}
                  discoverCard={discoverCard}
                />
              ))}
            </ScrollView>

            {/* Browse all */}
            <Text style={styles.sectionHeading} accessibilityRole="header">
              Browse all
            </Text>
            <View style={styles.categoryGrid}>
              {discoverFeed.browseAll.map((categoryTile) => (
                <CategoryTileCard
                  key={categoryTile.id}
                  categoryTile={categoryTile}
                  isTall
                />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function CategoryTileCard({
  categoryTile,
  isTall = false,
}: {
  categoryTile: BrowseCategoryTile;
  isTall?: boolean;
}) {
  return (
    <PressableFeedback
      accessibilityLabel={categoryTile.title}
      onPress={() => {
        openSearchResults(categoryTile.query);
      }}
      style={[
        styles.categoryTile,
        isTall && styles.tallCategoryTile,
        { backgroundColor: categoryTile.backgroundColor },
      ]}
    >
      <Image
        source={IMAGE_ASSETS[categoryTile.imageKey]}
        style={[styles.categoryArt, isTall && styles.tallCategoryArt]}
        contentFit="cover"
      />
      <Text style={styles.categoryTitle}>{categoryTile.title}</Text>
    </PressableFeedback>
  );
}

function DiscoverVideoCard({ discoverCard }: { discoverCard: DiscoverCard }) {
  return (
    <PressableFeedback
      accessibilityLabel={discoverCard.title}
      onPress={() => {
        openSearchResults(discoverCard.query);
      }}
      style={styles.discoverCard}
    >
      <Image
        source={IMAGE_ASSETS[discoverCard.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <Text style={styles.discoverTitle}>{discoverCard.title}</Text>
    </PressableFeedback>
  );
}

function openSearchResults(searchQuery: string) {
  router.push({ pathname: '/search/results', params: { q: searchQuery } });
}

function openCameraNotice() {
  Alert.alert('Camera', 'Code scanning is not available yet.');
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  avatar: {
    minWidth: 32,
    minHeight: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: colors.background,
    fontSize: 16,
  },
  screenTitle: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  cameraButton: {
    width: 32,
    height: 32,
    marginRight: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorMessage: {
    color: colors.textSecondary,
    fontSize: 15,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 17,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
  },
  searchPlaceholder: {
    flex: 1,
    color: colors.background,
    fontSize: 15.5,
  },
  sectionHeading: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  categoryTile: {
    flexBasis: '40%',
    flexGrow: 1,
    minHeight: 64,
    padding: spacing.sm,
    paddingTop: 9,
    borderRadius: 6,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  tallCategoryTile: {
    minHeight: 108,
  },
  categoryArt: {
    position: 'absolute',
    top: 9,
    right: -8,
    width: 56,
    height: 56,
    transform: [{ rotate: '25deg' }],
  },
  tallCategoryArt: {
    top: 25,
    right: -11,
    width: 60,
    height: 60,
  },
  categoryTitle: {
    maxWidth: '78%',
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  discoverRail: {
    marginTop: spacing.xs,
    marginHorizontal: -spacing.lg,
  },
  discoverRailContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  discoverCard: {
    width: 110,
    height: 191,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    justifyContent: 'flex-end',
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  discoverTitle: {
    color: colors.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
