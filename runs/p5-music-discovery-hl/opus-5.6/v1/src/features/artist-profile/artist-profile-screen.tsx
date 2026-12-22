import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistProfileContent } from '@/features/artist-profile/artist-profile-content';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';

export interface ArtistProfileScreenProps {
  artistSlug: string;
}

function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const {
    data: artist,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  return (
    <View style={styles.container}>
      {artist ? (
        <ArtistProfileContent artist={artist} />
      ) : (
        <View style={[styles.status, { paddingTop: insets.top }]}>
          {isPending ? (
            <LoadingIndicator />
          ) : (
            <StatusMessage
              title="Couldn’t load this artist"
              description="Check your connection and try again."
              onRetry={() => void refetch()}
            />
          )}
        </View>
      )}

      <IconButton
        testID="back-button"
        accessibilityLabel="Back"
        symbolName="chevron.left"
        symbolSize={20}
        symbolWeight="medium"
        tintColor={colors.textPrimary}
        onPress={goBack}
        style={[styles.backButton, { top: insets.top - 13 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  status: {
    flex: 1,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 9,
  },
});
