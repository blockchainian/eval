import { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistActionRow } from '@/features/artist-profile/artist-action-row';
import { ArtistClipsSection } from '@/features/artist-profile/artist-clips-section';
import { ArtistContentTabs } from '@/features/artist-profile/artist-content-tabs';
import { ArtistEventsSection } from '@/features/artist-profile/artist-events-section';
import { ArtistHeroHeader } from '@/features/artist-profile/artist-hero-header';
import { ArtistMerchSection } from '@/features/artist-profile/artist-merch-section';
import { PopularTrackList } from '@/features/artist-profile/popular-track-list';
import { useArtistPlayback } from '@/features/artist-profile/use-artist-playback';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistProfileScreenProps {
  artistSlug: string;
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const { top: topInset } = useSafeAreaInsets();
  const {
    data: artist,
    isPending,
    refetch,
  } = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  return (
    <View style={styles.screen}>
      {artist ? (
        <ArtistProfileContent key={artist.slug} artist={artist} />
      ) : (
        <View style={styles.statusArea}>
          {isPending ? (
            <ActivityIndicator
              accessibilityLabel="Loading"
              color={colors.textPrimary}
            />
          ) : (
            <StatusMessage
              title="Unable to load artist profile"
              onRetry={() => {
                void refetch();
              }}
            />
          )}
        </View>
      )}

      {/* Pinned above the scrolling hero so it stays reachable. */}
      <PressableFeedback
        accessibilityLabel="Go back"
        haptic="selection"
        onPress={leaveArtistProfile}
        style={[styles.backButton, { top: topInset }]}
      >
        <SymbolView
          name="chevron.left"
          size={22}
          tintColor={colors.textPrimary}
          weight="semibold"
        />
      </PressableFeedback>
    </View>
  );
}

function leaveArtistProfile(): void {
  if (router.canDismiss()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

interface ArtistProfileContentProps {
  artist: ArtistProfileResponse;
}

function ArtistProfileContent({ artist }: ArtistProfileContentProps) {
  const [selectedTabLabel, setSelectedTabLabel] = useState(artist.tabs[0]);
  const tabBarHeight = useTabBarHeight();
  const { toggleArtistPlayback, toggleTrackPlayback, toggleShuffle } =
    useArtistPlayback(artist);

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: tabBarHeight + spacing.xxl }}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
    >
      <ArtistHeroHeader
        artistName={artist.name}
        heroImageKey={artist.heroImageKey}
      />

      <Text style={styles.monthlyListeners}>
        {artist.monthlyListenersLabel}
      </Text>

      <ArtistActionRow
        artist={artist}
        onTogglePlayback={toggleArtistPlayback}
        onToggleShuffle={toggleShuffle}
      />

      <ArtistContentTabs
        tabLabels={artist.tabs}
        selectedTabLabel={selectedTabLabel}
        onSelectTab={setSelectedTabLabel}
      />

      <View style={styles.tabPanel}>
        {selectedTabLabel === 'Music' ? (
          <PopularTrackList
            tracks={artist.popularTracks}
            playback={artist.playback}
            onToggleTrackPlayback={toggleTrackPlayback}
          />
        ) : null}

        {selectedTabLabel === 'Clips' ? (
          <ArtistClipsSection clips={artist.clips} />
        ) : null}

        {selectedTabLabel === 'Events' ? (
          <ArtistEventsSection events={artist.events} />
        ) : null}

        {selectedTabLabel === 'Merch' ? (
          <ArtistMerchSection merchItems={artist.merch} />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  statusArea: {
    flex: 1,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 6,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthlyListeners: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    color: colors.textSecondary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  tabPanel: {
    paddingTop: spacing.xl,
  },
});
