import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { BrowseTile } from '@/features/search-home/browse-tile';
import { DiscoverCarousel } from '@/features/search-home/discover-carousel';
import { SearchBarButton } from '@/features/search-home/search-bar-button';
import { SearchHomeHeader } from '@/features/search-home/search-home-header';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing, typography } from '@/theme';

function openResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

function openEmptySearch() {
  router.push('/search/results');
}

function showCameraAlert() {
  Alert.alert('Scan a code', 'Point your camera at a music code to open it.');
}

export function SearchHomeScreen() {
  const tabBarInset = useTabBarInset();
  const {
    data: discover,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarInset }}
      >
        <SearchHomeHeader
          viewer={discover?.viewer}
          onPressCamera={showCameraAlert}
        />

        {isPending ? <LoadingIndicator /> : null}

        {!isPending && !discover ? (
          <StatusMessage
            title="Couldn’t load Search"
            description="Check your connection and try again."
            onRetry={() => void refetch()}
          />
        ) : null}

        {discover ? (
          <>
            <SearchBarButton
              placeholder={discover.searchPlaceholder}
              onPress={openEmptySearch}
            />

            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Start browsing
            </Text>
            <View style={styles.tileGrid}>
              {discover.startBrowsing.map((category) => (
                <BrowseTile
                  key={category.id}
                  category={category}
                  size="compact"
                  onPress={() => openResults(category.query)}
                />
              ))}
            </View>

            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Discover something new
            </Text>
            <DiscoverCarousel
              cards={discover.discoverSomethingNew}
              onSelectCard={(card) => openResults(card.query)}
            />

            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Browse all
            </Text>
            <View style={styles.tileGrid}>
              {discover.browseAll.map((category) => (
                <BrowseTile
                  key={category.id}
                  category={category}
                  size="tall"
                  onPress={() => openResults(category.query)}
                />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    lineHeight: 24,
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
});
