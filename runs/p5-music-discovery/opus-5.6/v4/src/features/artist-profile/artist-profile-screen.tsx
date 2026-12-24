import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistProfileContent } from '@/features/artist-profile/artist-profile-content';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';

function goBackToSearch() {
  if (router.canDismiss()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

export interface ArtistProfileScreenProps {
  slug: string;
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const {
    data: artist,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });

  function renderArtist() {
    if (isPending) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator
            accessibilityLabel="Loading artist"
            color={colors.accent}
          />
        </View>
      );
    }

    if (!artist) {
      return (
        <View style={styles.centered}>
          <StatusMessage
            title="Couldn't load this artist"
            description="Check your connection and try again."
            onRetry={() => void refetch()}
          />
        </View>
      );
    }

    return <ArtistProfileContent key={artist.id} artist={artist} />;
  }

  return (
    <View style={styles.screen}>
      {renderArtist()}

      <View style={[styles.backButton, { top: insets.top }]}>
        <IconButton
          symbolName="chevron.left"
          accessibilityLabel="Back"
          onPress={goBackToSearch}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: spacing.xs,
  },
});
