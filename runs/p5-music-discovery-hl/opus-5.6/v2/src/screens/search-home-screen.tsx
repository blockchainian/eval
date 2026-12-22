import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoadErrorMessage } from '@/components/ui/load-error-message';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { SectionHeading } from '@/components/ui/section-heading';
import { BrowseCategoryGrid } from '@/features/discover/browse-category-grid';
import { DiscoverCardList } from '@/features/discover/discover-card-list';
import { SearchBarLink } from '@/features/discover/search-bar-link';
import { SearchHomeHeader } from '@/features/discover/search-home-header';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, layout, spacing } from '@/theme';

export function SearchHomeScreen() {
  const tabBarClearance = useTabBarClearance();
  const { data: discover, error, refetch } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  if (!discover) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        {error ? (
          <LoadErrorMessage error={error} onRetry={() => void refetch()} />
        ) : (
          <LoadingIndicator />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarClearance }]}
      >
        <SearchHomeHeader viewer={discover.viewer} />
        <SearchBarLink placeholder={discover.searchPlaceholder} />

        <View style={styles.browseSection}>
          <SectionHeading title="Start browsing" />
          <BrowseCategoryGrid tiles={discover.startBrowsing} tileHeight={64} artworkTop={4} />
        </View>

        <View style={styles.discoverSection}>
          <SectionHeading title="Discover something new" />
          <DiscoverCardList cards={discover.discoverSomethingNew} />
        </View>

        <View style={styles.browseSection}>
          <SectionHeading title="Browse all" />
          <BrowseCategoryGrid tiles={discover.browseAll} tileHeight={106} artworkTop={32} />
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
    gap: 17,
    paddingTop: spacing.lg,
    paddingHorizontal: layout.screenPadding,
  },
  browseSection: {
    gap: spacing.lg,
  },
  discoverSection: {
    gap: spacing.xl,
  },
});
