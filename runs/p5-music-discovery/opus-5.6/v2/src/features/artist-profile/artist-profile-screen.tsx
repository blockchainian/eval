import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { LoadError } from '@/components/ui/load-error';
import { ArtistActionRow } from '@/features/artist-profile/components/artist-action-row';
import { ArtistHero } from '@/features/artist-profile/components/artist-hero';
import { ArtistTabContent } from '@/features/artist-profile/components/artist-tab-content';
import { ArtistTabStrip } from '@/features/artist-profile/components/artist-tab-strip';
import { useArtistPlayback } from '@/features/artist-profile/use-artist-playback';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/query-keys';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

const BACK_BUTTON_ROW_HEIGHT = 44;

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
  const { top } = useSafeAreaInsets();
  const { data: artist, isPending, refetch } = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  return (
    <View style={styles.screen}>
      {artist ? (
        <ArtistProfile artist={artist} />
      ) : (
        <View style={{ paddingTop: top + BACK_BUTTON_ROW_HEIGHT }}>
          {isPending ? (
            <ActivityIndicator
              accessibilityLabel="Loading"
              color={colors.textPrimary}
              style={styles.loading}
            />
          ) : (
            <LoadError message="Unable to load this artist" onRetry={refetch} />
          )}
        </View>
      )}

      <IconButton
        symbolName="chevron.left"
        size={24}
        weight="semibold"
        tintColor={colors.textPrimary}
        accessibilityLabel="Go back"
        onPress={goBack}
        style={[styles.backButton, { top: top + 10 }]}
      />
    </View>
  );
}

function ArtistProfile({ artist }: { artist: ArtistProfileResponse }) {
  const { top } = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const [selectedTab, setSelectedTab] = useState(artist.tabs[0]);
  const { togglePlayback, toggleShuffle, toggleTrack } =
    useArtistPlayback(artist);

  // Darken behind the status bar and back button once content scrolls under it.
  const scrollOffset = useSharedValue(0);
  const handleScroll = useAnimatedScrollHandler((event) => {
    scrollOffset.set(event.contentOffset.y);
  });
  const topScrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollOffset.get(), [120, 220], [0, 1], 'clamp'),
  }));

  return (
    <>
      <Animated.ScrollView
        contentInsetAdjustmentBehavior="never"
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: tabBarHeight + spacing.xxl }}
      >
        <ArtistHero name={artist.name} imageKey={artist.heroImageKey} />

        <ArtistActionRow
          artist={artist}
          onTogglePlayback={togglePlayback}
          onToggleShuffle={toggleShuffle}
        />

        <ArtistTabStrip
          tabs={artist.tabs}
          selectedTab={selectedTab}
          onSelectTab={setSelectedTab}
        />

        <ArtistTabContent
          artist={artist}
          selectedTab={selectedTab}
          onToggleTrack={toggleTrack}
        />
      </Animated.ScrollView>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.topScrim,
          { height: top + BACK_BUTTON_ROW_HEIGHT },
          topScrimStyle,
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  loading: {
    marginTop: 96,
  },
  backButton: {
    position: 'absolute',
    left: spacing.lg,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    backgroundColor: colors.artistBackground,
  },
});
