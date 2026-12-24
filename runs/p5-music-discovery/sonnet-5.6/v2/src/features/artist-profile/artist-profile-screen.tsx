import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { ArtistBackButton } from '@/features/artist-profile/artist-back-button';
import { ArtistProfileContent } from '@/features/artist-profile/artist-profile-content';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';

export function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const {
    data: artist,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });

  // Cached profiles stay on screen even if a background refetch fails.
  if (artist) {
    return (
      <View testID="artist-profile" style={styles.screen}>
        <ArtistProfileContent key={artist.slug} artist={artist} />
      </View>
    );
  }

  return (
    <View testID="artist-profile" style={[styles.screen, styles.status]}>
      {isPending ? (
        <ActivityIndicator accessibilityLabel="Loading artist" color={colors.accent} />
      ) : (
        <>
          <Text style={styles.errorMessage}>Unable to load artist profile.</Text>
          <HapticPressable
            accessibilityLabel="Try again"
            onPress={() => refetch()}
            style={styles.retryButton}
          >
            <Text style={styles.retryLabel}>Try again</Text>
          </HapticPressable>
        </>
      )}

      <ArtistBackButton />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  status: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 16,
  },
  errorMessage: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  retryButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 22,
    borderCurve: 'continuous',
  },
  retryLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
