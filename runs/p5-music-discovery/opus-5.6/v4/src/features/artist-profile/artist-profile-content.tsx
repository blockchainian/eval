import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTabBarClearance } from '@/components/navigation/tab-bar-metrics';
import { ArtistActionRow } from '@/features/artist-profile/artist-action-row';
import { ArtistContentTabs } from '@/features/artist-profile/artist-content-tabs';
import { ArtistHero } from '@/features/artist-profile/artist-hero';
import { ArtistTabContent } from '@/features/artist-profile/artist-tab-content';
import { usePlaybackControls } from '@/features/artist-profile/use-playback-controls';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistProfileContentProps {
  artist: ArtistProfileResponse;
}

export function ArtistProfileContent({ artist }: ArtistProfileContentProps) {
  const [activeTab, setActiveTab] = useState(artist.tabs[0]);
  const tabBarClearance = useTabBarClearance();
  const { togglePlayback, toggleTrack, toggleShuffle } =
    usePlaybackControls(artist);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: tabBarClearance }}
      scrollIndicatorInsets={{ bottom: tabBarClearance }}
      indicatorStyle="white"
    >
      <ArtistHero name={artist.name} heroImageKey={artist.heroImageKey} />

      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <ArtistActionRow
        artist={artist}
        onTogglePlayback={togglePlayback}
        onToggleShuffle={toggleShuffle}
      />

      <ArtistContentTabs
        tabs={artist.tabs}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <ArtistTabContent
        artist={artist}
        activeTab={activeTab}
        onToggleTrack={toggleTrack}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  monthlyListeners: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
