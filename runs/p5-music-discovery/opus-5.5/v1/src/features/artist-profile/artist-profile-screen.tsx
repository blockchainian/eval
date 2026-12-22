import { useState, type ReactElement } from 'react';
import { Alert, FlatList, Share, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '@/components/music/event-row';
import { IconButton } from '@/components/ui/icon-button';
import { StatusView } from '@/components/ui/status-view';
import { ArtistActionRow } from '@/features/artist-profile/artist-action-row';
import { ArtistContentTabs } from '@/features/artist-profile/artist-content-tabs';
import { ArtistHero } from '@/features/artist-profile/artist-hero';
import { ClipRow } from '@/features/artist-profile/clip-row';
import { MerchRow } from '@/features/artist-profile/merch-row';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { usePlaybackControl } from '@/features/artist-profile/use-playback-control';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { showActionMenu } from '@/lib/action-menu';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { playImpactHaptic, playSelectionHaptic } from '@/lib/haptics';
import { colors, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

type ArtistListRow =
  | { kind: 'track'; key: string; track: ArtistPopularTrack }
  | { kind: 'clip'; key: string; clip: ArtistClip }
  | { kind: 'event'; key: string; event: ArtistEventItem }
  | { kind: 'merch'; key: string; item: ArtistMerchItem };

function buildTabRows(artist: ArtistProfileResponse, tab: string): ArtistListRow[] {
  switch (tab.toLowerCase()) {
    case 'music':
      return artist.popularTracks.map((track) => ({ kind: 'track', key: track.id, track }));
    case 'clips':
      return artist.clips.map((clip) => ({ kind: 'clip', key: clip.id, clip }));
    case 'events':
      return artist.events.map((event) => ({ kind: 'event', key: event.id, event }));
    case 'merch':
      return artist.merch.map((item) => ({ kind: 'merch', key: item.id, item }));
    default:
      return [];
  }
}

function goBack(): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace('/search');
}

function previewClip(clip: ArtistClip | undefined, artistName: string): void {
  playSelectionHaptic();
  Alert.alert(clip?.title ?? artistName, clip ? `Clip preview • ${clip.durationLabel}` : undefined, [
    { text: 'Close', style: 'cancel' },
  ]);
}

export interface ArtistProfileScreenProps {
  slug: string;
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [selectedTab, setSelectedTab] = useState<string | null>(null);

  const profile = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();
  const playback = usePlaybackControl();

  const artist = profile.data;

  const backButton = (
    <View style={[styles.backButton, { top: insets.top + spacing.xs }]}>
      <IconButton
        symbol="chevron.left"
        size={20}
        accessibilityLabel="Back"
        onPress={goBack}
      />
    </View>
  );

  if (!artist) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 56 }]}>
        {profile.isError ? (
          <StatusView
            kind="message"
            title="Couldn't load this artist"
            message={profile.error.message}
            onRetry={() => void profile.refetch()}
          />
        ) : (
          <StatusView kind="loading" label="Loading artist" />
        )}
        {backButton}
      </View>
    );
  }

  const activeTab = selectedTab ?? artist.tabs[0] ?? '';
  const rows = buildTabRows(artist, activeTab);
  const { activeTrackId, isPlaying } = artist.playback;

  const toggleFollow = () => {
    playImpactHaptic();
    followArtist.mutate({ slug: artist.slug, following: !artist.isFollowing });
  };

  const toggleSave = (itemId: string, isSaved: boolean) => {
    playImpactHaptic();
    saveItem.mutate({ itemId, saved: !isSaved });
  };

  const togglePlay = () => {
    playImpactHaptic();
    const firstTrack = artist.popularTracks[0];
    if (!activeTrackId && firstTrack) {
      playback.mutate({ trackId: firstTrack.id, isPlaying: true });
      return;
    }

    playback.mutate({ isPlaying: !isPlaying });
  };

  const selectTrack = (track: ArtistPopularTrack) => {
    playSelectionHaptic();
    if (track.id === activeTrackId) {
      playback.mutate({ isPlaying: !isPlaying });
      return;
    }

    playback.mutate({ trackId: track.id, isPlaying: true });
  };

  const openArtistMenu = () => {
    showActionMenu(artist.name, [
      { label: artist.isFollowing ? 'Unfollow' : 'Follow', onSelect: toggleFollow },
      {
        label: 'Share',
        onSelect: () => {
          void Share.share({
            message: artist.name,
            url: Linking.createURL(`/search/artist/${artist.slug}`),
          });
        },
      },
    ]);
  };

  const openTrackMenu = (track: ArtistPopularTrack) => {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => toggleSave(track.id, track.isSaved),
      },
    ]);
  };

  const renderRow = ({ item }: { item: ArtistListRow }): ReactElement => {
    switch (item.kind) {
      case 'track':
        return (
          <PopularTrackRow
            track={item.track}
            isActive={item.track.id === activeTrackId}
            isPlaying={isPlaying}
            onPress={selectTrack}
            onOpenMenu={openTrackMenu}
          />
        );
      case 'clip':
        return <ClipRow clip={item.clip} onPress={(clip) => previewClip(clip, artist.name)} />;
      case 'event':
        return (
          <EventRow
            event={item.event}
            onToggleSave={(event) => toggleSave(event.id, event.isSaved)}
          />
        );
      case 'merch':
        return <MerchRow item={item.item} />;
    }
  };

  const listHeader = (
    <View>
      <ArtistHero name={artist.name} imageKey={artist.heroImageKey} />
      <ArtistActionRow
        artist={artist}
        onOpenClipPreview={() => previewClip(artist.clips[0], artist.name)}
        onToggleFollow={toggleFollow}
        onOpenMenu={openArtistMenu}
        onToggleShuffle={() => {
          playSelectionHaptic();
          playback.mutate({ shuffleEnabled: !artist.playback.shuffleEnabled });
        }}
        onTogglePlay={togglePlay}
      />
      <View style={styles.tabs}>
        <ArtistContentTabs
          tabs={artist.tabs}
          activeTab={activeTab}
          onSelect={(tab) => {
            playSelectionHaptic();
            setSelectedTab(tab);
          }}
        />
      </View>
      {activeTab.toLowerCase() === 'music' ? (
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Popular
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <StatusView kind="message" title={`No ${activeTab.toLowerCase()} yet`} />
        }
        contentContainerStyle={{ paddingBottom: clearance }}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
      />
      {backButton}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  backButton: {
    position: 'absolute',
    left: spacing.lg,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    marginTop: spacing.lg,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
});
