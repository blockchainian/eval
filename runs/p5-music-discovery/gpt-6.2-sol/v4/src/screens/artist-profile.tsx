import { selectionAsync } from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EventRow } from '@/components/ui/event-row';
import { IconButton } from '@/components/ui/music-actions';
import { useArtistProfile, useFollowArtist, useSaveItem, useUpdatePlayback } from '@/hooks/use-music';
import { useTabClearance } from '@/hooks/use-tab-clearance';
import { ARTIST_BACKGROUND, ProfileHeader, showClipPreview } from '@/screens/artist/profile-header';
import { ClipRow, MerchRow, PopularTrackRow } from '@/screens/artist/profile-rows';
import { colors } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

type ProfileSectionRow =
  | { kind: 'track'; track: ArtistPopularTrack }
  | { kind: 'clip'; clip: ArtistClip }
  | { kind: 'event'; event: ArtistEventItem }
  | { kind: 'merch'; merch: ArtistMerchItem };

function getSectionRows(artist: ArtistProfileResponse, activeTab: string): ProfileSectionRow[] {
  switch (activeTab) {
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

function getRowKey(row: ProfileSectionRow): string {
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

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const profileQuery = useArtistProfile(slug);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  if (profileQuery.data) {
    return <ArtistProfile key={slug} artist={profileQuery.data} onBack={goBack} />;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <IconButton name="chevron.left" label="Back" size={22} onPress={goBack} />
      <View style={styles.status}>
        {profileQuery.isPending ? (
          <ActivityIndicator accessibilityLabel="Loading artist profile" color={colors.accent} />
        ) : (
          <Text accessibilityRole="alert" style={styles.statusText}>Unable to load artist profile.</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

function ArtistProfile({ artist, onBack }: { artist: ArtistProfileResponse; onBack: () => void }) {
  const [selectedTab, setSelectedTab] = useState(artist.tabs[0]);
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();
  const updatePlayback = useUpdatePlayback(artist.slug);
  const tabClearance = useTabClearance();
  const { playback } = artist;
  const activeTab = artist.tabs.includes(selectedTab) ? selectedTab : artist.tabs[0];
  const sectionRows = getSectionRows(artist, activeTab);

  function toggleFollow() {
    followArtist.mutate(artist.slug);
  }

  function selectTab(tab: string) {
    if (tab !== activeTab) {
      void selectionAsync().catch(() => {});
      setSelectedTab(tab);
    }
  }

  function togglePlayback() {
    const trackId = playback.activeTrackId ?? artist.popularTracks[0]?.id;
    if (trackId) {
      void selectionAsync().catch(() => {});
      updatePlayback.mutate({ trackId, isPlaying: !playback.isPlaying });
    }
  }

  function selectTrack(trackId: string) {
    const isPlayingTrack = playback.isPlaying && playback.activeTrackId === trackId;
    void selectionAsync().catch(() => {});
    updatePlayback.mutate({ trackId, isPlaying: !isPlayingTrack });
  }

  function toggleShuffle() {
    void selectionAsync().catch(() => {});
    updatePlayback.mutate({ shuffleEnabled: !playback.shuffleEnabled });
  }

  function openArtistMenu() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: artist.name,
        options: [artist.isFollowing ? 'Unfollow' : 'Follow', 'Cancel'],
        cancelButtonIndex: 1,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        if (selectedIndex === 0) {
          toggleFollow();
        }
      },
    );
  }

  function openTrackMenu(track: ArtistPopularTrack) {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: track.title,
        options: [track.isSaved ? 'Remove from Library' : 'Save to Library', 'Cancel'],
        cancelButtonIndex: 1,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        if (selectedIndex === 0) {
          saveItem.mutate(track.id);
        }
      },
    );
  }

  function renderSectionRow(row: ProfileSectionRow) {
    switch (row.kind) {
      case 'track':
        return (
          <PopularTrackRow
            track={row.track}
            isPlaying={playback.isPlaying && playback.activeTrackId === row.track.id}
            playbackPending={updatePlayback.isPending}
            savePending={saveItem.isPending}
            onPlay={() => selectTrack(row.track.id)}
            onMenu={() => openTrackMenu(row.track)}
          />
        );
      case 'clip':
        return <ClipRow clip={row.clip} onPreview={() => showClipPreview(row.clip)} />;
      case 'event':
        return (
          <EventRow
            event={row.event}
            disabled={saveItem.isPending}
            onToggleSave={() => saveItem.mutate(row.event.id)}
          />
        );
      case 'merch':
        return <MerchRow merch={row.merch} />;
    }
  }

  return (
    <FlatList
      data={sectionRows}
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: tabClearance }}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
      keyExtractor={getRowKey}
      ListHeaderComponent={
        <>
          <ProfileHeader
            artist={artist}
            activeTab={activeTab}
            followPending={followArtist.isPending}
            playbackPending={updatePlayback.isPending}
            onBack={onBack}
            onFollow={toggleFollow}
            onMenu={openArtistMenu}
            onSelectTab={selectTab}
            onShuffle={toggleShuffle}
            onTogglePlayback={togglePlayback}
          />
          {activeTab === 'Music' && (
            <Text accessibilityRole="header" style={styles.sectionTitle}>Popular</Text>
          )}
        </>
      }
      renderItem={({ item: row }) => <View style={styles.sectionRow}>{renderSectionRow(row)}</View>}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ARTIST_BACKGROUND,
  },
  status: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 4,
    marginHorizontal: 16,
  },
  sectionRow: {
    paddingHorizontal: 16,
  },
});
