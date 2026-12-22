import { useState } from 'react';
import { FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '@/components/catalog/event-row';
import { ArtistActions } from '@/features/artist-profile/artist-actions';
import { ArtistHero } from '@/features/artist-profile/artist-hero';
import { ArtistTabs } from '@/features/artist-profile/artist-tabs';
import {
  buildArtistTabRows,
  type ArtistTabRow,
} from '@/features/artist-profile/build-artist-tab-rows';
import { ClipRow } from '@/features/artist-profile/clip-row';
import { MerchRow } from '@/features/artist-profile/merch-row';
import { PopularHeading } from '@/features/artist-profile/popular-heading';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { showClipPreview } from '@/features/artist-profile/show-clip-preview';
import { useArtistPlayback } from '@/features/artist-profile/use-artist-playback';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistProfileContentProps {
  artist: ArtistProfileResponse;
}

export function ArtistProfileContent({ artist }: ArtistProfileContentProps) {
  const [activeTab, setActiveTab] = useState(artist.tabs[0]);
  const tabBarInset = useTabBarInset();
  const insets = useSafeAreaInsets();
  const { togglePlaying, toggleShuffle, toggleTrack } =
    useArtistPlayback(artist);

  function openClipPreview() {
    const previewClip =
      artist.clips.find(
        (clip) => clip.imageKey === artist.clipPreviewImageKey,
      ) ?? artist.clips[0];

    if (previewClip) {
      showClipPreview(previewClip);
    }
  }

  function renderTabRow(row: ArtistTabRow) {
    switch (row.kind) {
      case 'popular-heading':
        return <PopularHeading />;
      case 'track':
        return (
          <PopularTrackRow
            track={row.track}
            isActive={row.track.id === artist.playback.activeTrackId}
            isPlaying={artist.playback.isPlaying}
            onPress={() => toggleTrack(row.track.id)}
          />
        );
      case 'clip':
        return (
          <ClipRow
            clip={row.clip}
            onPress={() => showClipPreview(row.clip)}
          />
        );
      case 'event':
        return <EventRow event={row.event} />;
      case 'merch':
        return <MerchRow merchItem={row.merchItem} />;
    }
  }

  return (
    <FlatList
      testID="artist-profile-list"
      data={buildArtistTabRows(artist, activeTab)}
      keyExtractor={(row) => row.key}
      // The hero runs under the status bar, so insets are applied by hand.
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustsScrollIndicatorInsets={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: tabBarInset + insets.bottom }}
      ListHeaderComponent={
        <>
          <ArtistHero name={artist.name} heroImageKey={artist.heroImageKey} />
          <ArtistActions
            artist={artist}
            onPressClipPreview={openClipPreview}
            onToggleShuffle={toggleShuffle}
            onTogglePlaying={togglePlaying}
          />
          <ArtistTabs
            tabs={artist.tabs}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
          />
        </>
      }
      renderItem={({ item: row }) => renderTabRow(row)}
    />
  );
}
