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
import { BrowseTileCard } from '@/features/search-home/browse-tile-card';
import { DiscoverVerticalCard } from '@/features/search-home/discover-vertical-card';
import { fetchDiscover } from '@/lib/api/client';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { queryKeys } from '@/lib/query-keys';
import {
  colors,
  radius,
  spacing,
  TAB_BAR_CONTENT_HEIGHT,
  typography,
} from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

function chunkIntoPairs(tiles: BrowseCategoryTile[]): BrowseCategoryTile[][] {
  const rows: BrowseCategoryTile[][] = [];
  for (let i = 0; i < tiles.length; i += 2) {
    rows.push(tiles.slice(i, i + 2));
  }
  return rows;
}

export function SearchHomeScreen() {
  const insets = useSafeAreaInsets();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  const navigateToQuery = (query: string) => {
    router.push({
      pathname: '/search/results',
      params: { q: query },
    });
  };

  const handleCameraPress = () => {
    triggerSelectionHaptic();
    Alert.alert(
      'Camera Search',
      'Point your camera at a song code to discover music.',
      [{ text: 'OK' }],
    );
  };

  const bottomPadding = TAB_BAR_CONTENT_HEIGHT + Math.max(insets.bottom, 8) + 24;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomPadding },
        ]}
      >
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            {data ? (
              <View
                testID="viewer-avatar"
                accessible
                accessibilityLabel={data.viewer.displayName}
                style={[
                  styles.avatar,
                  { backgroundColor: data.viewer.avatarBgColor },
                ]}
              >
                <Text style={styles.avatarInitial}>{data.viewer.initial}</Text>
              </View>
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]} />
            )}
            <Text accessibilityRole="header" style={styles.screenTitle}>
              Search
            </Text>
          </View>

          <Pressable
            testID="camera-search-button"
            accessibilityRole="button"
            accessibilityLabel="Camera search"
            hitSlop={10}
            onPress={handleCameraPress}
            style={({ pressed }) => [
              styles.cameraButton,
              pressed && styles.pressed,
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
          testID="search-entry-bar"
          accessibilityRole="button"
          accessibilityLabel={data?.searchPlaceholder ?? 'Search'}
          onPress={() => {
            triggerSelectionHaptic();
            router.push('/search/results');
          }}
          style={({ pressed }) => [
            styles.searchEntryBar,
            pressed && styles.searchEntryBarPressed,
          ]}
        >
          <SymbolView
            name="magnifyingglass"
            tintColor={colors.textOnLight}
            size={20}
          />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {data?.searchPlaceholder ?? ''}
          </Text>
        </Pressable>

        {isLoading ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        ) : error ? (
          <View style={styles.stateContainer}>
            <Text style={styles.errorText}>
              Unable to load discovery feed.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading discovery feed"
              onPress={() => {
                void refetch();
              }}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.retryLabel}>Retry</Text>
            </Pressable>
          </View>
        ) : data ? (
          <>
            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionHeading}>
                Start browsing
              </Text>
              <View style={styles.compactGrid}>
                {chunkIntoPairs(data.startBrowsing).map((pair, rowIndex) => (
                  <View key={rowIndex} style={styles.gridRow}>
                    {pair.map((tile) => (
                      <BrowseTileCard
                        key={tile.id}
                        tile={tile}
                        variant="compact"
                        onPress={(selected) => navigateToQuery(selected.query)}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionHeading}>
                Discover something new
              </Text>
              <View style={styles.discoverRow}>
                {data.discoverSomethingNew.map((card) => (
                  <DiscoverVerticalCard
                    key={card.id}
                    card={card}
                    onPress={(selected) => navigateToQuery(selected.query)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionHeading}>
                Browse all
              </Text>
              <View style={styles.tallGrid}>
                {chunkIntoPairs(data.browseAll).map((pair, rowIndex) => (
                  <View key={rowIndex} style={styles.gridRow}>
                    {pair.map((tile) => (
                      <BrowseTileCard
                        key={tile.id}
                        tile={tile}
                        variant="tall"
                        onPress={(selected) => navigateToQuery(selected.query)}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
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
  avatar: {
    width: 33,
    height: 33,
    borderRadius: 16.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholder: {
    backgroundColor: colors.surface,
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  screenTitle: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginBottom: spacing.xl,
  },
  searchEntryBarPressed: {
    opacity: 0.9,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#2B2B2B',
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  compactGrid: {
    gap: 14,
  },
  tallGrid: {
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
  stateContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textOnLight,
  },
  pressed: {
    opacity: 0.7,
  },
});
