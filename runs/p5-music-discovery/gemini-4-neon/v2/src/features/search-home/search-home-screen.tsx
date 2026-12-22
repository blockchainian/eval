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
import { ScreenFeedbackState } from '@/components/ui/screen-feedback-state';
import { BrowseCategoryCard } from '@/features/search-home/browse-category-card';
import { DiscoverVerticalCard } from '@/features/search-home/discover-vertical-card';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { fetchDiscover } from '@/lib/api/client';
import { musicQueryKeys } from '@/lib/api/queries';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

function chunkIntoPairs<T>(items: T[]): T[][] {
  const pairs: T[][] = [];
  for (let index = 0; index < items.length; index += 2) {
    pairs.push(items.slice(index, index + 2));
  }
  return pairs;
}

export function SearchHomeScreen() {
  const insets = useSafeAreaInsets();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: musicQueryKeys.discover(),
    queryFn: fetchDiscover,
  });

  const navigateToSearch = (query?: string) => {
    if (query) {
      router.push({
        pathname: '/search/results',
        params: { q: query },
      });
      return;
    }

    router.push('/search/results');
  };

  const handleOpenCamera = () => {
    triggerSelectionHaptic();
    Alert.alert(
      'Scan Code',
      'Camera code scanning is not available in this simulator.',
      [{ text: 'OK' }],
    );
  };

  const handleSearchBarPress = () => {
    triggerSelectionHaptic();
    navigateToSearch();
  };

  const handleBrowseTilePress = (tile: BrowseCategoryTile) => {
    navigateToSearch(tile.query);
  };

  const handleDiscoverCardPress = (card: DiscoverCard) => {
    navigateToSearch(card.query);
  };

  const bottomContentPadding =
    layout.tabBarContentHeight + insets.bottom + spacing.xxl;

  if (isPending) {
    return (
      <View
        style={[
          styles.container,
          styles.centered,
          { paddingTop: insets.top },
        ]}
      >
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ScreenFeedbackState
          testID="discover-error-state"
          title="Couldn't load Search"
          message="Check your connection to the local catalog and try again."
          actionLabel="Try again"
          onActionPress={() => {
            void refetch();
          }}
        />
      </View>
    );
  }

  const startBrowsingRows = chunkIntoPairs(data.startBrowsing);
  const browseAllRows = chunkIntoPairs(data.browseAll);

  return (
    <View style={styles.container}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: bottomContentPadding,
          },
        ]}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <View
              testID="viewer-avatar"
              accessible
              accessibilityLabel={`${data.viewer.displayName} profile`}
              style={[
                styles.viewerAvatar,
                { backgroundColor: data.viewer.avatarBgColor },
              ]}
            >
              <Text style={styles.viewerInitial}>{data.viewer.initial}</Text>
            </View>
            <Text style={styles.screenHeading} accessibilityRole="header">
              Search
            </Text>
          </View>

          <Pressable
            testID="camera-button"
            accessibilityRole="button"
            accessibilityLabel="Open camera scanner"
            onPress={handleOpenCamera}
            style={({ pressed }) => [
              styles.cameraButton,
              pressed && styles.iconPressed,
            ]}
          >
            <SymbolView
              name="camera"
              size={22}
              tintColor={colors.textPrimary}
            />
          </Pressable>
        </View>

        {/* Search Entry Bar */}
        <Pressable
          testID="search-entry-bar"
          accessibilityRole="button"
          accessibilityLabel={data.searchPlaceholder}
          onPress={handleSearchBarPress}
          style={({ pressed }) => [
            styles.searchEntryBar,
            pressed && styles.searchEntryPressed,
          ]}
        >
          <SymbolView
            name="magnifyingglass"
            size={20}
            tintColor={colors.textOnLight}
          />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {data.searchPlaceholder}
          </Text>
        </Pressable>

        {/* Start browsing */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading} accessibilityRole="header">
            Start browsing
          </Text>

          <View style={styles.startBrowsingGrid}>
            {startBrowsingRows.map((row, rowIndex) => (
              <View key={`start-row-${rowIndex}`} style={styles.gridRow}>
                {row.map((tile) => (
                  <BrowseCategoryCard
                    key={tile.id}
                    tile={tile}
                    variant="compact"
                    onPress={handleBrowseTilePress}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>

        {/* Discover something new */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading} accessibilityRole="header">
            Discover something new
          </Text>

          <View style={styles.discoverRow}>
            {data.discoverSomethingNew.map((card) => (
              <DiscoverVerticalCard
                key={card.id}
                card={card}
                onPress={handleDiscoverCardPress}
              />
            ))}
          </View>
        </View>

        {/* Browse all */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading} accessibilityRole="header">
            Browse all
          </Text>

          <View style={styles.browseAllGrid}>
            {browseAllRows.map((row, rowIndex) => (
              <View key={`browse-all-row-${rowIndex}`} style={styles.gridRow}>
                {row.map((tile) => (
                  <BrowseCategoryCard
                    key={tile.id}
                    tile={tile}
                    variant="tall"
                    onPress={handleBrowseTilePress}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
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
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  viewerAvatar: {
    width: 33,
    height: 33,
    borderRadius: 16.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  screenHeading: {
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
  iconPressed: {
    opacity: 0.65,
  },
  searchEntryBar: {
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
    marginBottom: spacing.xxl,
  },
  searchEntryPressed: {
    opacity: 0.9,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textOnLight,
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
  discoverRow: {
    flexDirection: 'row',
    gap: 16,
  },
});
