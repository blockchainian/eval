import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/ui/action-button';
import { fetchArtistProfile } from '@/lib/api/client';
import { useMusicActions } from '@/lib/api/music-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { ArtistClip, ArtistPopularTrack, ArtistProfileResponse } from '@/types/music';

const green = '#1ED860';
const secondary = '#B3B3B3';

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [tabIndex, setTabIndex] = useState(0);
  const { data: artist, isError, refetch } = useQuery({
    queryKey: ['catalog', 'artist', slug],
    queryFn: () => fetchArtistProfile(slug),
  });

  if (!artist) {
    return (
      <View style={styles.loading}>
        <BackButton />
        {isError ? (
          <ActionButton onPress={() => refetch()}>
            <Text style={styles.title}>Unable to load artist. Try again</Text>
          </ActionButton>
        ) : (
          <ActivityIndicator color={green} />
        )}
      </View>
    );
  }

  const activeTab = artist.tabs[tabIndex];
  return (
    <FlatList
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={styles.profile}
      data={tabIndex === 0 ? artist.popularTracks : []}
      ListHeaderComponent={
        <>
          <View style={styles.hero}>
            <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
            <BackButton />
            <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
          </View>

          <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
          <ArtistControls artist={artist} />

          <View style={styles.tabs}>
            {artist.tabs.map((label, index) => {
              const isSelected = index === tabIndex;
              return (
                <ActionButton
                  key={label}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: isSelected }}
                  style={[styles.tab, isSelected && styles.selectedTab]}
                  onPress={() => setTabIndex(index)}
                >
                  <Text style={[styles.tabLabel, isSelected && styles.selectedLabel]}>{label}</Text>
                </ActionButton>
              );
            })}
          </View>

          {tabIndex === 0 && <Text accessibilityRole="header" style={styles.heading}>Popular</Text>}
        </>
      }
      ListEmptyComponent={<ArtistSection artist={artist} activeTab={activeTab} />}
      renderItem={({ item: track }) => (
        <TrackRow track={track} isActive={artist.playback.activeTrackId === track.id} isPlaying={artist.playback.isPlaying} />
      )}
    />
  );
}

function BackButton() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();

  return (
    <ActionButton
      accessibilityLabel="Back"
      style={[styles.back, { top: Math.max(top - 13, 8) }]}
      onPress={() => router.canGoBack() ? router.back() : router.replace('/search')}
    >
      <SymbolView name="chevron.left" tintColor="white" size={18} weight="medium" />
    </ActionButton>
  );
}

function ArtistControls({ artist }: { artist: ArtistProfileResponse }) {
  const { changePlayback, toggleFollow } = useMusicActions();
  const { isPlaying, activeTrackId, shuffleEnabled } = artist.playback;
  const followLabel = artist.isFollowing ? 'Following' : 'Follow';
  const firstClip = artist.clips[0];

  function changeFollowStatus() {
    toggleFollow(artist.slug);
  }

  function openArtistMenu() {
    Alert.alert(artist.name, undefined, [
      { text: artist.isFollowing ? 'Unfollow' : 'Follow', onPress: changeFollowStatus },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.controls}>
      {firstClip && (
        <ActionButton accessibilityLabel="Preview clip" style={styles.preview} onPress={() => previewClip(firstClip)}>
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.thumbnail} />
        </ActionButton>
      )}

      <ActionButton
        accessibilityLabel={followLabel}
        accessibilityState={{ selected: artist.isFollowing }}
        style={styles.follow}
        onPress={changeFollowStatus}
      >
        <Text style={styles.followLabel}>{followLabel}</Text>
      </ActionButton>

      <ActionButton accessibilityLabel={`More options for ${artist.name}`} style={styles.artistMenu} onPress={openArtistMenu}>
        <SymbolView name="ellipsis" tintColor="white" size={20} />
      </ActionButton>

      <ActionButton
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: shuffleEnabled }}
        style={styles.shuffle}
        onPress={() => changePlayback({ shuffleEnabled: !shuffleEnabled })}
      >
        <SymbolView name="shuffle" tintColor={shuffleEnabled ? green : secondary} size={27} />
      </ActionButton>

      <ActionButton
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        accessibilityState={{ selected: isPlaying, disabled: !artist.popularTracks.length }}
        disabled={!artist.popularTracks.length}
        style={styles.play}
        onPress={() => changePlayback({ trackId: activeTrackId ?? artist.popularTracks[0].id, isPlaying: !isPlaying })}
      >
        <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} tintColor="black" size={20} />
      </ActionButton>
    </View>
  );
}

function TrackRow({ track, isActive, isPlaying }: {
  track: ArtistPopularTrack;
  isActive: boolean;
  isPlaying: boolean;
}) {
  const { toggleSaved, changePlayback } = useMusicActions();

  function openTrackMenu() {
    Alert.alert(track.title, undefined, [
      { text: track.isSaved ? 'Remove from Library' : 'Save to Library', onPress: () => toggleSaved(track.id) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.track}>
      <ActionButton
        accessibilityLabel={track.title}
        accessibilityState={{ selected: isActive }}
        onPress={() => changePlayback({ trackId: track.id, isPlaying: !isActive || !isPlaying })}
        hitSlop={0}
        style={styles.trackButton}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />
        <View style={styles.details}>
          <Text style={[styles.title, isActive && styles.activeTitle]}>{track.title}</Text>
          <View style={styles.trackInfo}>
            {track.hasVideo && <SymbolView name="play.rectangle" tintColor={secondary} size={13} />}
            <Text style={styles.subtitle}>{track.hasVideo ? 'Video • ' : ''}{track.playCountDisplay}</Text>
          </View>
        </View>
        {track.isSaved && <SymbolView name="checkmark.circle.fill" tintColor={green} size={20} />}
      </ActionButton>

      <ActionButton
        accessibilityLabel={`More options for ${track.title}`}
        accessibilityState={{ selected: track.isSaved }}
        onPress={openTrackMenu}
        style={styles.trackMenu}
      >
        <SymbolView name="ellipsis" size={21} tintColor="#808080" />
      </ActionButton>
    </View>
  );
}

function ArtistSection({ artist, activeTab }: { artist: ArtistProfileResponse; activeTab: string }) {
  const { toggleSaved } = useMusicActions();

  switch (activeTab) {
    case 'Clips':
      return artist.clips.map((clip) => (
        <ActionButton key={clip.id} style={styles.sectionRow} accessibilityLabel={clip.title} onPress={() => previewClip(clip)}>
          <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.cover} />
          <View style={styles.details}>
            <Text style={styles.title}>{clip.title}</Text>
            <Text style={styles.subtitle}>{clip.durationLabel}</Text>
          </View>
        </ActionButton>
      ));
    case 'Events':
      return artist.events.map((event) => (
        <View key={event.id} style={styles.sectionRow}>
          <View style={styles.date}>
            <Text style={styles.subtitle}>{event.monthShort}</Text>
            <Text style={styles.title}>{event.dayOfMonth}</Text>
          </View>
          <View style={styles.details}>
            <Text style={styles.title}>{event.title}</Text>
            <Text style={styles.subtitle}>{event.subtitle}</Text>
          </View>
          <ActionButton
            accessibilityLabel={`${event.isSaved ? 'Remove' : 'Save'} ${event.title} ${event.monthShort} ${event.dayOfMonth}`}
            accessibilityState={{ checked: event.isSaved }}
            onPress={() => toggleSaved(event.id)}
          >
            <SymbolView
              name={event.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
              tintColor={event.isSaved ? green : secondary}
              size={24}
            />
          </ActionButton>
        </View>
      ));
    case 'Merch':
      return artist.merch.map((product) => (
        <View key={product.id} style={styles.sectionRow}>
          <Image source={IMAGE_ASSETS[product.imageKey]} style={styles.cover} />
          <View style={styles.details}>
            <Text style={styles.title}>{product.title}</Text>
            <Text style={styles.subtitle}>{product.priceDisplay}</Text>
          </View>
        </View>
      ));
    default:
      return null;
  }
}

function previewClip(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111' },
  profile: { flexGrow: 1, backgroundColor: '#111', paddingBottom: 100 },
  hero: { width: '100%', aspectRatio: 393 / 318, justifyContent: 'flex-end' },
  back: { position: 'absolute', left: 9, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  name: { marginHorizontal: 16, marginBottom: 9, fontSize: 48, fontWeight: '800', letterSpacing: -2.4, color: 'white' },
  listeners: { marginHorizontal: 16, marginVertical: 8, lineHeight: 18, color: secondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16 },
  preview: { width: 32, height: 40, padding: 2, borderRadius: 7, backgroundColor: '#A9A9A9', borderCurve: 'continuous' },
  thumbnail: { flex: 1, borderRadius: 5, borderCurve: 'continuous' },
  follow: {
    marginLeft: 24, minWidth: 72, minHeight: 32, paddingHorizontal: 12, flexShrink: 1,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 16, borderColor: '#808080',
  },
  followLabel: { color: 'white', fontSize: 13, fontWeight: '700' },
  artistMenu: { marginLeft: 24, width: 24, alignItems: 'center', justifyContent: 'center', height: 24 },
  shuffle: { marginLeft: 'auto', marginRight: 18 },
  play: { height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: green },
  tabs: { marginLeft: 16, flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 },
  tab: { minHeight: 40, alignItems: 'center', minWidth: 34, paddingTop: 10, paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  selectedTab: { borderBottomColor: green },
  tabLabel: { color: secondary, fontSize: 16, lineHeight: 21 },
  selectedLabel: { letterSpacing: -0.5, fontWeight: '700', color: 'white' },
  heading: { color: 'white', letterSpacing: -0.5, fontWeight: '700', fontSize: 20, lineHeight: 24, marginHorizontal: 16, marginTop: 20, marginBottom: 8 },
  track: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10 },
  trackButton: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 64, columnGap: 12, paddingVertical: 8 },
  trackMenu: { alignItems: 'center', justifyContent: 'center', width: 44, height: 44 },
  rank: { width: 14, fontSize: 13, color: 'white', textAlign: 'center' },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  details: { flex: 1, gap: 5 },
  title: { color: 'white', fontSize: 16, lineHeight: 20 },
  activeTitle: { color: green },
  trackInfo: { flexDirection: 'row', alignItems: 'center', columnGap: 4 },
  subtitle: { fontSize: 13, lineHeight: 17, color: secondary, fontVariant: ['tabular-nums'] },
  sectionRow: { flexDirection: 'row', columnGap: 12, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  date: { width: 48, alignItems: 'center' },
});
