import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { BrowseAllTile } from '@/features/search-home/browse-all-tile';
import { DiscoverCardTile } from '@/features/search-home/discover-card-tile';
import { SearchEntryBar } from '@/features/search-home/search-entry-bar';
import { SearchTopBar } from '@/features/search-home/search-top-bar';
import { StartBrowsingTile } from '@/features/search-home/start-browsing-tile';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing, typography } from '@/theme';

function openSearchResults(searchQuery: string) {
  router.push({ pathname: '/search/results', params: { q: searchQuery } });
}

export function SearchHomeScreen() {
  const tabBarHeight = useTabBarHeight();
  const {
    data: discoverFeed,
    isError,
    refetch,
  } = useQuery({ queryKey: queryKeys.discover, queryFn: fetchDiscover });

  if (!discoverFeed) {
    return (
      <View style={styles.statusContainer}>
        {isError ? (
          <>
            <Text style={styles.errorText}>Unable to load Search.</Text>
            <HapticPressable style={styles.retryButton} onPress={() => refetch()}>
              <Text style={styles.retryText}>Try again</Text>
            </HapticPressable>
          </>
        ) : (
          <ActivityIndicator color={colors.accent} accessibilityLabel="Loading Search" />
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + spacing.lg }]}>
        <SearchTopBar viewer={discoverFeed.viewer} />

        <SearchEntryBar
          placeholder={discoverFeed.searchPlaceholder}
          onPress={() => router.push('/search/results')}
        />

        {/* Start browsing */}
        <Text style={styles.sectionHeading} accessibilityRole="header">
          Start browsing
        </Text>
        <View style={styles.startBrowsingGrid}>
          {discoverFeed.startBrowsing.map((tile) => (
            <StartBrowsingTile key={tile.id} tile={tile} onPress={() => openSearchResults(tile.query)} />
          ))}
        </View>

        {/* Discover something new */}
        <Text style={styles.sectionHeading} accessibilityRole="header">
          Discover something new
        </Text>
        <View style={styles.discoverRow}>
          {discoverFeed.discoverSomethingNew.map((card) => (
            <DiscoverCardTile key={card.id} card={card} onPress={() => openSearchResults(card.query)} />
          ))}
        </View>

        {/* Browse all */}
        <Text style={styles.sectionHeading} accessibilityRole="header">
          Browse all
        </Text>
        <View style={styles.browseAllGrid}>
          {discoverFeed.browseAll.map((tile) => (
            <BrowseAllTile key={tile.id} tile={tile} onPress={() => openSearchResults(tile.query)} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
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
  sectionHeading: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  startBrowsingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  discoverRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  browseAllGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 15,
  },
  statusContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  retryText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
