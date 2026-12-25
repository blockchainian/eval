import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistBackButton } from '@/features/artist-profile/artist-back-button';
import { ArtistProfileContent } from '@/features/artist-profile/artist-profile-content';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';

export function ArtistProfileScreen({ artistSlug }: { artistSlug: string }) {
  const {
    data: artist,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  function renderProfile() {
    if (artist) {
      return <ArtistProfileContent artist={artist} />;
    }

    if (error) {
      return (
        <StatusMessage
          title="Artist unavailable"
          description={error.message}
          onRetry={() => void refetch()}
        />
      );
    }

    return <ActivityIndicator accessibilityLabel="Loading artist" color={colors.accent} />;
  }

  return (
    <View style={styles.screen}>
      {renderProfile()}
      <ArtistBackButton />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.profileBackground,
  },
});
