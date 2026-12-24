import { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistActionRow } from '@/features/artist-profile/artist-action-row';
import { ArtistEventRow } from '@/features/artist-profile/artist-event-row';
import { ArtistHero, HERO_HEIGHT } from '@/features/artist-profile/artist-hero';
import { ArtistMediaRow } from '@/features/artist-profile/artist-media-row';
import { ArtistTabStrip } from '@/features/artist-profile/artist-tab-strip';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { useUpdatePlayback } from '@/features/artist-profile/use-playback';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { showActionMenu } from '@/lib/ui/show-action-menu';
import { colors } from '@/theme';
import type { ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

type PopularTrack = ArtistProfileResponse['popularTracks'][number];

function showRequestError(requestError: Error) {
  Alert.alert('Something went wrong', requestError.message);
}

export function ArtistProfileContent({ artist }: { artist: ArtistProfileResponse }) {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const [activeTab, setActiveTab] = useState(artist.tabs[0]);
  const [isPastHero, setIsPastHero] = useState(false);
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();
  const updatePlayback = useUpdatePlayback();
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;

  function changePlayback(playbackUpdate: PlaybackUpdateInput) {
    updatePlayback.mutate(playbackUpdate, { onError: showRequestError });
  }

  function togglePlay() {
    if (activeTrackId === null) {
      changePlayback({ trackId: artist.popularTracks[0]?.id, isPlaying: true });
    } else {
      changePlayback({ isPlaying: !isPlaying });
    }
  }

  function toggleTrack(trackId: string) {
    const isAlreadyPlaying = trackId === activeTrackId && isPlaying;
    changePlayback({ trackId, isPlaying: !isAlreadyPlaying });
  }

  function toggleShuffle() {
    changePlayback({ shuffleEnabled: !shuffleEnabled });
  }

  function toggleFollow() {
    followArtist.mutate(
      { slug: artist.slug, following: !artist.isFollowing },
      { onError: showRequestError },
    );
  }

  function toggleSaved(itemId: string, isSaved: boolean) {
    saveItem.mutate({ itemId, saved: !isSaved }, { onError: showRequestError });
  }

  function openArtistMenu() {
    showActionMenu(artist.name, [
      { label: artist.isFollowing ? 'Unfollow' : 'Follow', onSelect: toggleFollow },
      { label: shuffleEnabled ? 'Turn Shuffle Off' : 'Turn Shuffle On', onSelect: toggleShuffle },
    ]);
  }

  function openTrackMenu(track: PopularTrack) {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => toggleSaved(track.id, track.isSaved),
      },
    ]);
  }

  function openClipPreview() {
    const previewClip = artist.clips[0];
    Alert.alert(
      'Clip preview',
      previewClip ? `${previewClip.title} • ${previewClip.durationLabel}` : 'No clips yet.',
    );
  }

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const heroEdge = HERO_HEIGHT - insets.top;
    setIsPastHero(event.nativeEvent.contentOffset.y > heroEdge);
  }

  return (
    <>
      <ScrollView
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: tabBarHeight + 24 }}
      >
        <ArtistHero artistName={artist.name} heroImageKey={artist.heroImageKey} />

        <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

        <ArtistActionRow
          artistName={artist.name}
          clipPreviewImageKey={artist.clipPreviewImageKey}
          isFollowing={artist.isFollowing}
          isPlaying={isPlaying}
          isShuffleEnabled={shuffleEnabled}
          onOpenClipPreview={openClipPreview}
          onToggleFollow={toggleFollow}
          onOpenArtistMenu={openArtistMenu}
          onToggleShuffle={toggleShuffle}
          onTogglePlay={togglePlay}
        />

        <ArtistTabStrip tabs={artist.tabs} activeTab={activeTab} onSelectTab={setActiveTab} />

        {/* Tab content */}
        {activeTab === 'Music' && (
          <View>
            <Text accessibilityRole="header" style={styles.sectionHeading}>
              Popular
            </Text>
            {artist.popularTracks.map((track) => (
              <PopularTrackRow
                key={track.id}
                track={track}
                isPlaying={isPlaying && track.id === activeTrackId}
                onPress={() => toggleTrack(track.id)}
                onOpenMenu={() => openTrackMenu(track)}
              />
            ))}
          </View>
        )}

        {activeTab === 'Clips' && (
          <View style={styles.secondarySection}>
            {artist.clips.map((clip) => (
              <ArtistMediaRow
                key={clip.id}
                title={clip.title}
                detail={clip.durationLabel}
                imageKey={clip.imageKey}
              />
            ))}
          </View>
        )}

        {activeTab === 'Events' && (
          <View style={styles.secondarySection}>
            {artist.events.map((event) => (
              <ArtistEventRow
                key={event.id}
                event={event}
                onToggleSave={() => toggleSaved(event.id, event.isSaved)}
              />
            ))}
          </View>
        )}

        {activeTab === 'Merch' && (
          <View style={styles.secondarySection}>
            {artist.merch.map((merchItem) => (
              <ArtistMediaRow
                key={merchItem.id}
                title={merchItem.title}
                detail={merchItem.priceDisplay}
                imageKey={merchItem.imageKey}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Keeps scrolled content from colliding with the status bar */}
      {isPastHero && <View style={[styles.statusBarBackdrop, { height: insets.top }]} />}
    </>
  );
}

const styles = StyleSheet.create({
  monthlyListeners: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  sectionHeading: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  secondarySection: {
    paddingTop: 12,
  },
  statusBarBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    backgroundColor: colors.artistBackground,
  },
});
