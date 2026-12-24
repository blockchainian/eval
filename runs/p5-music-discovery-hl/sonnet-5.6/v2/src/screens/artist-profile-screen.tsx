import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { ArtistActions } from '@/features/artist-profile/artist-actions';
import { ArtistBackButton, ArtistHero } from '@/features/artist-profile/artist-hero';
import { ClipRow, EventRow, MerchRow } from '@/features/artist-profile/artist-section-rows';
import { ArtistTabs } from '@/features/artist-profile/artist-tabs';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { useArtistPlayback } from '@/features/artist-profile/use-artist-playback';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { ApiRequestError, fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

type ArtistSectionItem =
  | { kind: 'track'; id: string; track: ArtistPopularTrack }
  | { kind: 'clip'; id: string; clip: ArtistClip }
  | { kind: 'event'; id: string; event: ArtistEventItem }
  | { kind: 'merch'; id: string; merch: ArtistMerchItem };

function listSectionItems(artist: ArtistProfileResponse, tab: string): ArtistSectionItem[] {
  switch (tab) {
    case 'Music': {
      return artist.popularTracks.map((track) => ({ kind: 'track', id: track.id, track }));
    }
    case 'Clips': {
      return artist.clips.map((clip) => ({ kind: 'clip', id: clip.id, clip }));
    }
    case 'Events': {
      return artist.events.map((event) => ({ kind: 'event', id: event.id, event }));
    }
    case 'Merch': {
      return artist.merch.map((merch) => ({ kind: 'merch', id: merch.id, merch }));
    }
    default: {
      return [];
    }
  }
}

function ArtistProfileList({ artist }: { artist: ArtistProfileResponse }) {
  const tabBarHeight = useTabBarHeight();
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const activeTab = selectedTab ?? artist.tabs[0];
  const { activeTrackId, isPlaying, selectTrack } = useArtistPlayback(artist);

  function renderSectionItem({ item }: { item: ArtistSectionItem }) {
    switch (item.kind) {
      case 'track': {
        return (
          <PopularTrackRow
            track={item.track}
            isActive={item.track.id === activeTrackId}
            isPlaying={isPlaying}
            onSelectTrack={selectTrack}
          />
        );
      }
      case 'clip': {
        return <ClipRow clip={item.clip} />;
      }
      case 'event': {
        return <EventRow event={item.event} />;
      }
      case 'merch': {
        return <MerchRow merch={item.merch} />;
      }
    }
  }

  return (
    <FlatList
      data={listSectionItems(artist, activeTab)}
      keyExtractor={(item) => item.id}
      renderItem={renderSectionItem}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: tabBarHeight }}
      ListHeaderComponent={
        <View>
          <ArtistHero artistName={artist.name} heroImageKey={artist.heroImageKey} />
          <ArtistActions artist={artist} />
          <ArtistTabs tabs={artist.tabs} activeTab={activeTab} onSelectTab={setSelectedTab} />
          {activeTab === 'Music' ? (
            <Text accessibilityRole="header" style={styles.sectionHeading}>
              Popular
            </Text>
          ) : (
            <View style={styles.sectionGap} />
          )}
        </View>
      }
    />
  );
}

export function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const artistQuery = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
    retry: (failureCount, error) =>
      !(error instanceof ApiRequestError && error.status === 404) && failureCount < 2,
  });

  if (artistQuery.data) {
    return (
      <View style={styles.screen}>
        <ArtistProfileList artist={artistQuery.data} />
      </View>
    );
  }

  const isNotFound = artistQuery.error instanceof ApiRequestError && artistQuery.error.status === 404;

  return (
    <View style={[styles.screen, styles.status]}>
      <ArtistBackButton />

      {artistQuery.isError ? (
        <>
          <Text style={styles.statusMessage}>
            {isNotFound ? 'Artist not found' : 'Could not load this artist'}
          </Text>
          {!isNotFound && (
            <HapticPressable onPress={() => artistQuery.refetch()} style={styles.retry}>
              <Text style={styles.statusMessage}>Try again</Text>
            </HapticPressable>
          )}
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="Loading artist" color={colors.textSecondary} />
      )}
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
  },
  statusMessage: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  retry: {
    minHeight: 44,
    justifyContent: 'center',
  },
  sectionHeading: {
    paddingHorizontal: 16,
    marginTop: 21,
    marginBottom: 7,
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '700',
  },
  sectionGap: {
    height: 16,
  },
});
