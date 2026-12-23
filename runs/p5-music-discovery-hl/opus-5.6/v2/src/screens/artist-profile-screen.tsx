import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadErrorMessage } from '@/components/ui/load-error-message';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { ArtistActionBar } from '@/features/artist/artist-action-bar';
import { ArtistHero } from '@/features/artist/artist-hero';
import { ArtistNavigationBar } from '@/features/artist/artist-navigation-bar';
import { ArtistTabBar } from '@/features/artist/artist-tab-bar';
import { ArtistTabContent } from '@/features/artist/artist-tab-content';
import { useArtistPlayback } from '@/features/artist/use-artist-playback';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, layout, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistProfileScreenProps {
  slug: string;
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const { top } = useSafeAreaInsets();
  const scrollOffset = useSharedValue(0);
  const { data: artist, error, refetch } = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });

  const handleScroll = useAnimatedScrollHandler((event) => {
    scrollOffset.value = event.contentOffset.y;
  });

  return (
    <View style={styles.screen}>
      {artist ? (
        <Animated.ScrollView
          contentInsetAdjustmentBehavior="never"
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <ArtistProfileContent artist={artist} />
        </Animated.ScrollView>
      ) : (
        <View style={{ paddingTop: top + layout.minTouchTarget }}>
          {error ? (
            <LoadErrorMessage error={error} onRetry={() => void refetch()} />
          ) : (
            <LoadingIndicator />
          )}
        </View>
      )}

      <ArtistNavigationBar scrollOffset={scrollOffset} />
    </View>
  );
}

interface ArtistProfileContentProps {
  artist: ArtistProfileResponse;
}

function ArtistProfileContent({ artist }: ArtistProfileContentProps) {
  const [activeTab, setActiveTab] = useState(artist.tabs[0] ?? '');
  const { togglePlay, toggleTrack, toggleShuffle } = useArtistPlayback(artist);
  const tabBarClearance = useTabBarClearance();

  return (
    <View style={{ paddingBottom: tabBarClearance }}>
      <ArtistHero artist={artist} />
      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <ArtistActionBar
        artist={artist}
        onToggleShuffle={toggleShuffle}
        onTogglePlay={togglePlay}
      />

      <ArtistTabBar tabs={artist.tabs} activeTab={activeTab} onChangeTab={setActiveTab} />
      <ArtistTabContent artist={artist} activeTab={activeTab} onToggleTrack={toggleTrack} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  monthlyListeners: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    paddingTop: 9,
    paddingBottom: spacing.sm + 1,
    paddingHorizontal: layout.screenPadding,
    color: colors.textSecondary,
  },
});
