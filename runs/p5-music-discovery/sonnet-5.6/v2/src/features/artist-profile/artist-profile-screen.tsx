import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { ArtistHeader } from '@/features/artist-profile/artist-header';
import { ArtistTabBar } from '@/features/artist-profile/artist-tab-bar';
import { ArtistTabContent } from '@/features/artist-profile/artist-tab-content';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing, typography } from '@/theme';

export interface ArtistProfileScreenProps {
  artistSlug: string;
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const [selectedTabName, setSelectedTabName] = useState<string | null>(null);
  const { data: artist, error } = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const activeTabName = selectedTabName ?? artist?.tabs[0] ?? '';

  return (
    <View style={styles.screen}>
      {artist ? (
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingBottom: tabBarHeight }}
        >
          <ArtistHeader artist={artist} />

          <ArtistTabBar
            tabNames={artist.tabs}
            activeTabName={activeTabName}
            onSelectTab={setSelectedTabName}
          />

          <ArtistTabContent artist={artist} tabName={activeTabName} />
        </ScrollView>
      ) : (
        <View style={styles.status}>
          {error ? (
            <Text style={styles.errorText}>Unable to load artist profile.</Text>
          ) : (
            <ActivityIndicator color={colors.accent} />
          )}
        </View>
      )}

      {/* Floats above the hero so it stays reachable while scrolling. */}
      <PressableFeedback
        accessibilityLabel="Back"
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/search');
          }
        }}
        style={[styles.backButton, { top: Math.max(insets.top - 13, 0) }]}
      >
        <SymbolView name="chevron.left" tintColor={colors.textPrimary} size={22} />
      </PressableFeedback>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  status: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  backButton: {
    position: 'absolute',
    left: 9,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
