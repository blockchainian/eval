import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistActionRow } from '@/features/artist-profile/artist-action-row';
import { ArtistBackBar } from '@/features/artist-profile/artist-back-bar';
import {
  ARTIST_HERO_HEIGHT,
  ArtistHero,
} from '@/features/artist-profile/artist-hero';
import { ArtistTabContent } from '@/features/artist-profile/artist-tab-content';
import { ArtistTabStrip } from '@/features/artist-profile/artist-tab-strip';
import { usePlaybackControls } from '@/features/artist-profile/use-playback-controls';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { useSavedLibrary } from '@/hooks/use-saved-library';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { artistQueryOptions } from '@/lib/api/queries';
import { colors, layout, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

function leaveArtistProfile(): void {
  if (router.canDismiss()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

export interface ArtistProfileScreenProps {
  artistSlug: string;
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const artistQuery = useQuery(artistQueryOptions(artistSlug));

  const scrollOffset = useSharedValue(0);
  const trackScrollOffset = useAnimatedScrollHandler((event) => {
    scrollOffset.set(event.contentOffset.y);
  });

  return (
    <View style={styles.screen}>
      {artistQuery.data ? (
        <Animated.ScrollView
          onScroll={trackScrollOffset}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: tabBarInset + spacing.lg }}
        >
          <ArtistProfile artist={artistQuery.data} />
        </Animated.ScrollView>
      ) : (
        <View
          style={{ paddingTop: insets.top + layout.minimumTouchTarget }}
        >
          {artistQuery.isError ? (
            <StatusMessage
              heading="Unable to load artist profile."
              description="Check your connection and try again."
              onRetry={() => void artistQuery.refetch()}
            />
          ) : (
            <LoadingIndicator />
          )}
        </View>
      )}

      <ArtistBackBar
        scrollOffset={scrollOffset}
        heroHeight={ARTIST_HERO_HEIGHT}
        onGoBack={leaveArtistProfile}
      />
    </View>
  );
}

function ArtistProfile({ artist }: { artist: ArtistProfileResponse }) {
  const [activeTab, setActiveTab] = useState(artist.tabs[0]);
  const toggleFollow = useArtistFollow();
  const toggleSaved = useSavedLibrary();
  const { togglePlay, toggleTrack, toggleShuffle } =
    usePlaybackControls(artist);

  return (
    <>
      <ArtistHero artistName={artist.name} heroImageKey={artist.heroImageKey} />
      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <ArtistActionRow
        artist={artist}
        onToggleFollow={() => toggleFollow(artist)}
        onToggleShuffle={toggleShuffle}
        onTogglePlay={togglePlay}
      />

      <View style={styles.tabStrip}>
        <ArtistTabStrip
          tabs={artist.tabs}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
        />
      </View>

      <ArtistTabContent
        artist={artist}
        activeTab={activeTab}
        onToggleTrack={toggleTrack}
        onToggleSaved={toggleSaved}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  monthlyListeners: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: layout.screenGutter,
    paddingTop: spacing.sm,
  },
  tabStrip: {
    paddingBottom: spacing.lg,
  },
});
