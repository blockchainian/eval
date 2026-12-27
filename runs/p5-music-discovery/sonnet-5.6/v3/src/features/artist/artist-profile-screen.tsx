import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { ArtistHeader } from '@/features/artist/artist-header';
import { buildArtistTabRows } from '@/features/artist/artist-tab-rows';
import { useUpdatePlayback } from '@/features/artist/use-update-playback';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchArtistProfile } from '@/lib/api/client';
import { colors, spacing, typography } from '@/theme';

export function ArtistProfileScreen() {
  const { slug: artistSlug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const [selectedTabLabel, setSelectedTabLabel] = useState<string>();
  const updatePlayback = useUpdatePlayback();
  const { data: artist, error: artistError } = useQuery({
    queryKey: ['artist', artistSlug],
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const activeTabLabel = selectedTabLabel ?? artist?.tabs[0];

  return (
    <View style={styles.screen}>
      {artist && activeTabLabel ? (
        <FlatList
          data={buildArtistTabRows({
            artist,
            tabLabel: activeTabLabel,
            updatePlayback: updatePlayback.mutate,
          })}
          keyExtractor={(row) => row.id}
          renderItem={({ item: row }) => row.element}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingBottom: tabBarHeight }}
          ListHeaderComponent={
            <ArtistHeader
              artist={artist}
              activeTabLabel={activeTabLabel}
              onSelectTab={setSelectedTabLabel}
              updatePlayback={updatePlayback.mutate}
            />
          }
        />
      ) : (
        <View style={styles.statusArea}>
          {artistError ? (
            <Text style={styles.errorText}>{artistError.message}</Text>
          ) : (
            <ActivityIndicator color={colors.accent} />
          )}
        </View>
      )}

      {/* Back button floats over the hero artwork */}
      <FeedbackPressable
        accessibilityLabel="Back"
        onPress={goBack}
        style={[styles.backButton, { top: insets.top - 13 }]}
      >
        <SymbolView name="chevron.left" tintColor={colors.textPrimary} size={24} />
      </FeedbackPressable>
    </View>
  );
}

function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  statusArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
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
