import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '@/components/music/event-row';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenState } from '@/components/ui/screen-state';
import { ArtistActions } from '@/features/artist-profile/artist-actions';
import { ArtistHero } from '@/features/artist-profile/artist-hero';
import { ClipRow, MerchRow } from '@/features/artist-profile/artist-media-rows';
import { ArtistTabs } from '@/features/artist-profile/artist-tabs';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { usePlayback } from '@/features/artist-profile/use-playback';
import { useBottomContentInset } from '@/hooks/use-bottom-content-inset';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useToggleSaved } from '@/hooks/use-toggle-saved';
import { fetchArtistProfile } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, layout, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

export interface ArtistProfileScreenProps {
  slug: string;
}

type ArtistRow =
  | { kind: 'track'; key: string; track: ArtistPopularTrack }
  | { kind: 'clip'; key: string; clip: ArtistClip }
  | { kind: 'event'; key: string; event: ArtistEventItem }
  | { kind: 'merch'; key: string; item: ArtistMerchItem };

interface TabContent {
  heading: string;
  emptyMessage: string;
  rows: ArtistRow[];
}

function buildTabContent(artist: ArtistProfileResponse, tab: string): TabContent {
  switch (tab.toLowerCase()) {
    case 'music':
      return {
        heading: 'Popular',
        emptyMessage: 'No popular tracks yet.',
        rows: artist.popularTracks.map((track) => ({ kind: 'track', key: track.id, track })),
      };
    case 'clips':
      return {
        heading: 'Clips',
        emptyMessage: 'No clips yet.',
        rows: artist.clips.map((clip) => ({ kind: 'clip', key: clip.id, clip })),
      };
    case 'events':
      return {
        heading: 'Upcoming events',
        emptyMessage: 'No upcoming events.',
        rows: artist.events.map((event) => ({ kind: 'event', key: event.id, event })),
      };
    case 'merch':
      return {
        heading: 'Merch',
        emptyMessage: 'No merch available.',
        rows: artist.merch.map((item) => ({ kind: 'merch', key: item.id, item })),
      };
    default:
      return { heading: tab, emptyMessage: 'Nothing here yet.', rows: [] };
  }
}

function goBack(): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace('/search');
}

function showClipPreview(clip: ArtistClip | undefined, artistName: string): void {
  if (!clip) {
    Alert.alert(artistName, 'No clip preview available.');
    return;
  }

  Alert.alert(clip.title, `${artistName} • Clip preview • ${clip.durationLabel}`, [
    { text: 'Close', style: 'cancel' },
  ]);
}

function BackButton() {
  const insets = useSafeAreaInsets();
  return (
    <IconButton
      testID="artist-back"
      symbol="chevron.left"
      size={22}
      accessibilityLabel="Back"
      onPress={goBack}
      style={[styles.back, { top: insets.top - spacing.md }]}
    />
  );
}

function ArtistProfileContent({ artist }: { artist: ArtistProfileResponse }) {
  const bottomInset = useBottomContentInset();
  const [activeTab, setActiveTab] = useState(artist.tabs[0] ?? '');
  const followArtist = useFollowArtist();
  const toggleSaved = useToggleSaved();
  const playback = usePlayback(artist.slug, artist.playback, artist.popularTracks);

  const content = buildTabContent(artist, activeTab);
  const previewClip =
    artist.clips.find((clip) => clip.imageKey === artist.clipPreviewImageKey) ?? artist.clips[0];

  function toggleFollow() {
    followArtist.mutate({ slug: artist.slug, following: !artist.isFollowing });
  }

  function openArtistMenu() {
    showActionMenu({
      title: artist.name,
      options: [{ label: artist.isFollowing ? 'Unfollow' : 'Follow', onSelect: toggleFollow }],
    });
  }

  function openTrackMenu(track: ArtistPopularTrack) {
    showActionMenu({
      title: track.title,
      options: [
        {
          label: track.isSaved ? 'Remove from Library' : 'Save to Library',
          onSelect: () => toggleSaved.mutate({ itemId: track.id, saved: !track.isSaved }),
        },
      ],
    });
  }

  function renderRow({ item }: { item: ArtistRow }): ReactElement {
    switch (item.kind) {
      case 'track':
        return (
          <PopularTrackRow
            track={item.track}
            isActive={artist.playback.activeTrackId === item.track.id}
            isPlaying={artist.playback.isPlaying}
            onPress={() => playback.selectTrack(item.track.id)}
            onOpenMenu={() => openTrackMenu(item.track)}
          />
        );
      case 'clip':
        return <ClipRow clip={item.clip} onPress={() => showClipPreview(item.clip, artist.name)} />;
      case 'event':
        return (
          <EventRow
            event={item.event}
            onToggleSaved={() =>
              toggleSaved.mutate({ itemId: item.event.id, saved: !item.event.isSaved })
            }
          />
        );
      case 'merch':
        return <MerchRow item={item.item} />;
    }
  }

  const header = (
    <View>
      <ArtistHero name={artist.name} imageKey={artist.heroImageKey} />
      <ArtistActions
        artist={artist}
        onPressClip={() => showClipPreview(previewClip, artist.name)}
        onToggleFollow={toggleFollow}
        onOpenMenu={openArtistMenu}
        onToggleShuffle={playback.toggleShuffle}
        onTogglePlay={playback.togglePlay}
      />
      <ArtistTabs tabs={artist.tabs} activeTab={activeTab} onSelect={setActiveTab} />
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {content.heading}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        testID="artist-profile-list"
        data={content.rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={styles.empty}>{content.emptyMessage}</Text>}
        contentContainerStyle={{ paddingBottom: bottomInset }}
        showsVerticalScrollIndicator={false}
      />
      <BackButton />
    </View>
  );
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.artist(slug),
    queryFn: () => fetchArtistProfile(slug),
  });

  if (data) {
    return <ArtistProfileContent artist={data} />;
  }

  return (
    <View style={[styles.container, styles.centered]}>
      {isPending ? (
        <ScreenState kind="loading" accessibilityLabel="Loading artist" />
      ) : (
        <ScreenState
          kind="message"
          testID="artist-error"
          title="Couldn't load this artist"
          message={isError ? 'Check your connection and try again.' : undefined}
          actionLabel="Try again"
          onAction={() => void refetch()}
        />
      )}
      <BackButton />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  centered: {
    justifyContent: 'center',
  },
  back: {
    position: 'absolute',
    left: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.lg,
  },
});
