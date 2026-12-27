import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '@/components/music/event-row';
import { MediaRow } from '@/components/music/media-row';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistProfileHeader } from '@/features/artist-profile/artist-profile-header';
import { ArtistTrackRow } from '@/features/artist-profile/artist-track-row';
import { previewArtistClip } from '@/features/artist-profile/preview-artist-clip';
import { useArtistPlayback } from '@/features/artist-profile/use-artist-playback';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { ApiRequestError, fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
  AssetKey,
} from '@/types/music';

type ArtistSectionRow =
  | { kind: 'track'; track: ArtistPopularTrack }
  | { kind: 'clip'; clip: ArtistClip }
  | { kind: 'event'; event: ArtistEventItem }
  | { kind: 'merch'; merch: ArtistMerchItem };

export function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const {
    data: artist,
    error,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });

  if (artist) {
    return (
      <View style={styles.screen}>
        <ArtistProfileContent artist={artist} />
      </View>
    );
  }

  const isUnknownArtist =
    error instanceof ApiRequestError && error.status === 404;

  return (
    <View style={styles.screen}>
      <View style={styles.status}>
        {isFetching ? (
          <ActivityIndicator
            accessibilityLabel="Loading artist"
            color={colors.textSecondary}
          />
        ) : isUnknownArtist ? (
          <StatusMessage
            title="Artist not found"
            description="This artist may have been removed."
          />
        ) : (
          <StatusMessage
            title="Unable to load artist"
            description="Check your connection and try again."
            onRetry={() => void refetch()}
          />
        )}
      </View>

      <BackButton />
    </View>
  );
}

function ArtistProfileContent({ artist }: { artist: ArtistProfileResponse }) {
  const tabBarInset = useTabBarInset();
  const [selectedTab, setSelectedTab] = useState(artist.tabs[0]);
  const { togglePlayback, toggleTrack, toggleShuffle } =
    useArtistPlayback(artist);

  const renderSectionRow = ({ item: row }: { item: ArtistSectionRow }) => {
    switch (row.kind) {
      case 'track':
        return (
          <ArtistTrackRow
            track={row.track}
            isActive={row.track.id === artist.playback.activeTrackId}
            onPress={() => toggleTrack(row.track)}
          />
        );
      case 'clip':
        return (
          <HapticPressable
            accessibilityLabel={`${row.clip.title}, ${row.clip.durationLabel}`}
            accessibilityHint="Opens a preview"
            onPress={() => previewArtistClip(row.clip)}
            style={styles.row}
          >
            <MediaRow
              leading={<RowArtwork imageKey={row.clip.imageKey} />}
              title={row.clip.title}
              subtitle={row.clip.durationLabel}
            />
          </HapticPressable>
        );
      case 'event':
        return (
          <View style={styles.row}>
            <EventRow event={row.event} />
          </View>
        );
      case 'merch':
        return (
          <View style={styles.row}>
            <MediaRow
              leading={<RowArtwork imageKey={row.merch.imageKey} />}
              title={row.merch.title}
              subtitle={row.merch.priceDisplay}
            />
          </View>
        );
    }
  };

  return (
    <FlatList
      data={listSectionRows(artist, selectedTab)}
      keyExtractor={getSectionRowId}
      renderItem={renderSectionRow}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: tabBarInset + spacing.lg }}
      ListHeaderComponent={
        <ArtistProfileHeader
          artist={artist}
          backButton={<BackButton />}
          selectedTab={selectedTab}
          onSelectTab={setSelectedTab}
          onTogglePlayback={togglePlayback}
          onToggleShuffle={toggleShuffle}
        />
      }
      ListEmptyComponent={<StatusMessage title="Nothing here yet" />}
    />
  );
}

function BackButton() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  };

  return (
    <View style={[styles.backButton, { top: top - 13 }]}>
      <IconButton
        symbolName="chevron.left"
        symbolSize={18}
        color={colors.textPrimary}
        accessibilityLabel="Back"
        onPress={goBack}
      />
    </View>
  );
}

function RowArtwork({ imageKey }: { imageKey: AssetKey }) {
  return <Image source={IMAGE_ASSETS[imageKey]} style={styles.artwork} />;
}

function listSectionRows(
  artist: ArtistProfileResponse,
  tab: string,
): ArtistSectionRow[] {
  switch (tab) {
    case 'Music':
      return artist.popularTracks.map((track) => ({ kind: 'track', track }));
    case 'Clips':
      return artist.clips.map((clip) => ({ kind: 'clip', clip }));
    case 'Events':
      return artist.events.map((event) => ({ kind: 'event', event }));
    case 'Merch':
      return artist.merch.map((merch) => ({ kind: 'merch', merch }));
    default:
      return [];
  }
}

function getSectionRowId(row: ArtistSectionRow): string {
  switch (row.kind) {
    case 'track':
      return row.track.id;
    case 'clip':
      return row.clip.id;
    case 'event':
      return row.event.id;
    case 'merch':
      return row.merch.id;
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  status: {
    flex: 1,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 10,
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  artwork: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
});
