import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '@/components/music/event-row';
import { IconButton } from '@/components/ui/icon-button';
import { SectionTitle } from '@/components/ui/section-title';
import { StatusView } from '@/components/ui/status-view';
import { ArtistActions } from '@/features/artist-profile/artist-actions';
import { ArtistHero } from '@/features/artist-profile/artist-hero';
import { ArtistTabs } from '@/features/artist-profile/artist-tabs';
import { MediaRow } from '@/features/artist-profile/media-row';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { usePlaybackControls } from '@/hooks/use-playback-controls';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
  PlaybackState,
} from '@/types/music';

type ProfileRow =
  | { kind: 'track'; id: string; track: ArtistPopularTrack }
  | { kind: 'clip'; id: string; clip: ArtistClip }
  | { kind: 'event'; id: string; event: ArtistEventItem }
  | { kind: 'merch'; id: string; merch: ArtistMerchItem };

const IDLE_PLAYBACK: PlaybackState = {
  activeTrackId: null,
  isPlaying: false,
  shuffleEnabled: false,
};

function goBack() {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace('/search');
}

function buildRows(artist: ArtistProfileResponse, tabIndex: number): ProfileRow[] {
  switch (tabIndex) {
    case 1:
      return artist.clips.map((clip) => ({ kind: 'clip', id: clip.id, clip }));
    case 2:
      return artist.events.map((event) => ({ kind: 'event', id: event.id, event }));
    case 3:
      return artist.merch.map((merch) => ({ kind: 'merch', id: merch.id, merch }));
    default:
      return artist.popularTracks.map((track) => ({
        kind: 'track',
        id: track.id,
        track,
      }));
  }
}

function openClipPreview(clip: ArtistClip | undefined, artistName: string) {
  Alert.alert(
    clip?.title ?? artistName,
    clip ? `Clip preview • ${clip.durationLabel}` : undefined,
    [{ text: 'Close', style: 'cancel' }],
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

export function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const artistSlug = typeof slug === 'string' && slug.length > 0 ? slug : 'laufey';
  const insets = useSafeAreaInsets();
  const bottomInset = useTabBarInset();
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.artist(artistSlug),
    queryFn: () => fetchArtistProfile(artistSlug),
  });

  const playback = data?.playback ?? IDLE_PLAYBACK;
  const controls = usePlaybackControls(playback, data?.popularTracks[0]?.id);

  const backButton = (
    <IconButton
      testID="back-button"
      symbol="chevron.left"
      size={22}
      weight="medium"
      accessibilityLabel="Back"
      onPress={goBack}
      style={[styles.back, { top: insets.top - spacing.md }]}
    />
  );

  if (isPending || isError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.xxxl }]}>
        {isPending ? (
          <StatusView kind="loading" label="Loading artist" />
        ) : (
          <StatusView
            kind="message"
            title="Couldn't load this artist"
            message="Check your connection and try again."
            onRetry={() => void refetch()}
          />
        )}
        {backButton}
      </View>
    );
  }

  const artist = data;
  const activeTab = selectedTab ?? artist.tabs[0] ?? '';
  const tabIndex = Math.max(artist.tabs.indexOf(activeTab), 0);
  const rows = buildRows(artist, tabIndex);

  function toggleFollow() {
    followArtist.mutate({ slug: artist.slug, following: !artist.isFollowing });
  }

  function openArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: toggleFollow,
      },
    ]);
  }

  function openTrackMenu(track: ArtistPopularTrack) {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => saveItem.mutate({ itemId: track.id, saved: !track.isSaved }),
      },
    ]);
  }

  function renderRow({ item }: { item: ProfileRow }) {
    switch (item.kind) {
      case 'track':
        return (
          <PopularTrackRow
            track={item.track}
            isActive={playback.activeTrackId === item.track.id}
            isPlaying={playback.isPlaying}
            onPress={() => controls.selectTrack(item.track.id)}
            onOpenMenu={() => openTrackMenu(item.track)}
          />
        );
      case 'clip':
        return (
          <MediaRow
            testID={`clip-${item.clip.id}`}
            title={item.clip.title}
            detail={item.clip.durationLabel}
            imageKey={item.clip.imageKey}
            shape="portrait"
            onPress={() => openClipPreview(item.clip, artist.name)}
          />
        );
      case 'event':
        return (
          <EventRow
            event={item.event}
            onToggleSave={() =>
              saveItem.mutate({ itemId: item.event.id, saved: !item.event.isSaved })
            }
          />
        );
      case 'merch':
        return (
          <MediaRow
            testID={`merch-${item.merch.id}`}
            title={item.merch.title}
            detail={item.merch.priceDisplay}
            imageKey={item.merch.imageKey}
            shape="square"
          />
        );
    }
  }

  return (
    <View style={styles.container}>
      <FlatList
        testID="artist-profile-list"
        data={rows}
        keyExtractor={(row) => `${row.kind}-${row.id}`}
        renderItem={renderRow}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + spacing.xxl },
        ]}
        ListHeaderComponent={
          <View>
            <ArtistHero name={artist.name} imageKey={artist.heroImageKey} />
            <ArtistActions
              artist={artist}
              onOpenClipPreview={() => openClipPreview(artist.clips[0], artist.name)}
              onToggleFollow={toggleFollow}
              onOpenMenu={openArtistMenu}
              onToggleShuffle={controls.toggleShuffle}
              onTogglePlay={controls.togglePlay}
            />
            <ArtistTabs
              tabs={artist.tabs}
              activeTab={activeTab}
              onSelect={setSelectedTab}
            />
            {tabIndex === 0 ? (
              <SectionTitle style={styles.sectionTitle}>Popular</SectionTitle>
            ) : (
              <View style={styles.listGap} />
            )}
          </View>
        }
        ListHeaderComponentStyle={styles.header}
        style={styles.list}
      />
      {backButton}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.profileBackground,
  },
  list: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
  },
  header: {
    marginHorizontal: -spacing.lg,
  },
  sectionTitle: {
    paddingHorizontal: spacing.lg,
    marginTop: 22,
    marginBottom: 15,
  },
  listGap: {
    height: spacing.xl,
  },
  separator: {
    height: spacing.lg,
  },
  back: {
    position: 'absolute',
    left: spacing.sm + spacing.xxs,
  },
});
