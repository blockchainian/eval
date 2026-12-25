import { useState } from 'react';
import { FlatList } from 'react-native';
import { EventRow } from '@/components/catalog/event-row';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistHeader } from '@/features/artist-profile/artist-header';
import { ClipRow } from '@/features/artist-profile/clip-row';
import { MerchRow } from '@/features/artist-profile/merch-row';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import {
  buildSectionEntries,
  type ArtistSectionEntry,
} from '@/features/artist-profile/section-entries';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

/** One list for every tab, so the header and scroll position survive a tab switch. */
export function ArtistProfileContent({ artist }: { artist: ArtistProfileResponse }) {
  const tabBarInset = useTabBarInset();
  const [selectedTab, setSelectedTab] = useState<string | null>(null);

  const activeTab = selectedTab ?? artist.tabs[0] ?? '';
  const sectionEntries = buildSectionEntries(artist, activeTab);

  function renderSectionEntry({ item: entry }: { item: ArtistSectionEntry }) {
    switch (entry.kind) {
      case 'track':
        return <PopularTrackRow track={entry.track} playback={artist.playback} />;
      case 'clip':
        return <ClipRow clip={entry.clip} />;
      case 'event':
        return <EventRow event={entry.event} />;
      case 'merch':
        return <MerchRow merch={entry.merch} />;
    }
  }

  return (
    <FlatList
      testID="artist-profile"
      data={sectionEntries}
      keyExtractor={(entry) => entry.id}
      renderItem={renderSectionEntry}
      ListHeaderComponent={
        <ArtistHeader
          artist={artist}
          activeTab={activeTab}
          sectionHeading={sectionEntries[0]?.kind === 'track' ? 'Popular' : null}
          onSelectTab={setSelectedTab}
        />
      }
      ListEmptyComponent={<StatusMessage title={`No ${activeTab.toLowerCase()} available`} />}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: tabBarInset + spacing.lg }}
      scrollIndicatorInsets={{ bottom: tabBarInset }}
    />
  );
}
