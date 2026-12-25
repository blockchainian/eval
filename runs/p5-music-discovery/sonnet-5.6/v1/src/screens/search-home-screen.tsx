import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { BrowseAllTile, StartBrowsingTile } from '@/features/search-home/browse-tile';
import { DiscoverCardTile } from '@/features/search-home/discover-card';
import { SearchBarLink } from '@/features/search-home/search-bar-link';
import { SearchHomeHeader } from '@/features/search-home/search-home-header';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, radius, spacing } from '@/theme';

export function SearchHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const discoverQuery = useQuery({ queryKey: queryKeys.discover, queryFn: fetchDiscover });
  const discover = discoverQuery.data;

  if (discover === undefined) {
    return (
      <View style={[styles.screen, styles.status]}>
        {discoverQuery.isError ? (
          <>
            <Text style={styles.errorMessage}>Could not load Search.</Text>
            <HapticPressable
              accessibilityLabel="Try again"
              onPress={() => discoverQuery.refetch()}
              style={styles.retryButton}
            >
              <Text style={styles.retryLabel}>Try again</Text>
            </HapticPressable>
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Loading Search" color={colors.textPrimary} />
        )}
      </View>
    );
  }

  function openSearchResults(query: string) {
    router.push({ pathname: '/search/results', params: { q: query } });
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 10, paddingBottom: tabBarHeight },
      ]}
      data={discover.browseAll}
      keyExtractor={(tile) => tile.id}
      numColumns={2}
      columnWrapperStyle={[styles.tileRow, styles.browseRow]}
      ListHeaderComponent={
        <View>
          <SearchHomeHeader viewer={discover.viewer} />
          <SearchBarLink
            placeholder={discover.searchPlaceholder}
            onPress={() => router.push('/search/results')}
          />

          {/* Start browsing */}
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Start browsing
          </Text>
          <View style={styles.tileGrid}>
            {discover.startBrowsing.map((tile) => (
              <View key={tile.id} style={styles.gridCell}>
                <StartBrowsingTile tile={tile} onPress={() => openSearchResults(tile.query)} />
              </View>
            ))}
          </View>

          {/* Discover */}
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Discover something new
          </Text>
          <View style={[styles.tileRow, styles.discoverRow]}>
            {discover.discoverSomethingNew.map((card) => (
              <DiscoverCardTile
                key={card.id}
                card={card}
                onPress={() => openSearchResults(card.query)}
              />
            ))}
          </View>

          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Browse all
          </Text>
        </View>
      }
      renderItem={({ item: tile }) => (
        <BrowseAllTile tile={tile} onPress={() => openSearchResults(tile.query)} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  status: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  errorMessage: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
  },
  retryLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    marginTop: 16,
    marginBottom: 16,
    color: colors.textPrimary,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.lg,
  },
  gridCell: {
    flexDirection: 'row',
    width: '47.8%',
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  browseRow: {
    marginBottom: spacing.lg,
  },
  discoverRow: {
    marginTop: spacing.xs,
  },
});
