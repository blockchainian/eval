import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusMessage } from '@/components/ui/status-message';
import { DiscoverFeed } from '@/features/discover/discover-feed';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';

export function DiscoverScreen() {
  const { top: safeAreaTop } = useSafeAreaInsets();
  const { data, isPending, refetch } = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });

  return (
    <View style={[styles.screen, { paddingTop: safeAreaTop }]}>
      {data ? (
        <DiscoverFeed discover={data} />
      ) : isPending ? (
        <ActivityIndicator
          accessibilityLabel="Loading"
          color={colors.textPrimary}
          style={styles.loading}
        />
      ) : (
        <StatusMessage
          title="Something went wrong"
          description="Search could not be loaded."
          onRetry={() => void refetch()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
  },
});
