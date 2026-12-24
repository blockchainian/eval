import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTabBarClearance } from '@/components/navigation/tab-bar-metrics';
import { StatusMessage } from '@/components/ui/status-message';
import { DiscoverSections } from '@/features/search-home/discover-sections';
import { SearchHomeTopBar } from '@/features/search-home/search-home-top-bar';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';

export function SearchHomeScreen() {
  const tabBarClearance = useTabBarClearance();
  const {
    data: discover,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  function renderBody() {
    if (isPending) {
      return (
        <ActivityIndicator
          accessibilityLabel="Loading search"
          color={colors.textSecondary}
          style={styles.loadingIndicator}
        />
      );
    }

    if (!discover) {
      return (
        <StatusMessage
          title="Couldn't load Search"
          description="Check your connection and try again."
          onRetry={() => {
            void refetch();
          }}
        />
      );
    }

    return <DiscoverSections discover={discover} />;
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarClearance },
        ]}
        scrollIndicatorInsets={{ bottom: tabBarClearance }}
        indicatorStyle="white"
      >
        <SearchHomeTopBar viewer={discover?.viewer} />
        {renderBody()}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
  },
  loadingIndicator: {
    paddingVertical: 64,
  },
});
