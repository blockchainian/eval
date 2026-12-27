import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { ErrorStatus, LoadingStatus } from '@/components/ui/load-status';
import { ArtistContentTabs } from '@/features/artist-profile/artist-content-tabs';
import { ArtistProfileHeader } from '@/features/artist-profile/artist-profile-header';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';

export interface ArtistProfileScreenProps {
  artistSlug: string;
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const safeAreaInsets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const artistQuery = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  return (
    <View style={styles.screen}>
      {artistQuery.data ? (
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingBottom: tabBarHeight + spacing.lg }}
          scrollIndicatorInsets={{ bottom: tabBarHeight }}
        >
          <ArtistProfileHeader artist={artistQuery.data} />
          <ArtistContentTabs artist={artistQuery.data} />
        </ScrollView>
      ) : (
        <View style={styles.status}>
          {artistQuery.isError ? (
            <ErrorStatus
              title="Couldn't load this artist"
              onRetry={() => void artistQuery.refetch()}
            />
          ) : (
            <LoadingStatus />
          )}
        </View>
      )}

      <IconButton
        accessibilityLabel="Back"
        symbolName="chevron.left"
        size={18}
        color={colors.textPrimary}
        onPress={returnToSearch}
        style={[styles.backButton, { top: safeAreaInsets.top }]}
      />
    </View>
  );
}

function returnToSearch(): void {
  if (router.canDismiss()) {
    router.dismiss();
  } else {
    router.replace('/search');
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.backgroundNeutral,
  },
  status: {
    flex: 1,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 22,
  },
});
