import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  FollowButton,
  MusicButton,
  OverflowButton,
  SaveButton,
  useArtistFollow,
} from '@/components/music-controls';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

type ArtistEntry = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;
const green = '#1ED860';

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const [tabIndex, setTabIndex] = useState(0);
  const queryClient = useQueryClient();
  const queryKey = ['artist', slug];
  const { data: artist, isError } = useQuery({
    queryKey,
    queryFn: () => fetchArtistProfile(slug),
  });
  const playbackUpdate = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess(playback) {
      queryClient.setQueryData<ArtistProfileResponse>(queryKey, (profile) => {
        if (profile) {
          return { ...profile, playback };
        }
      });
    },
    onError: () => Alert.alert('Unable to update playback.'),
  });

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  const backButton = (
    <MusicButton
      accessibilityLabel="Back"
      style={[styles.backButton, { top: insets.top - 13 }]}
      onPress={goBack}
    >
      <SymbolView name="chevron.left" tintColor="white" size={16} />
    </MusicButton>
  );

  if (!artist) {
    return (
      <View style={styles.loadingContainer}>
        {backButton}
        {isError ? (
          <Text style={styles.title}>Unable to load artist profile.</Text>
        ) : (
          <ActivityIndicator color={green} />
        )}
      </View>
    );
  }

  const { playback, popularTracks, clips, events, merch } = artist;
  const entries = [popularTracks, clips, events, merch][tabIndex];
  const activeTrackId = playback.activeTrackId ?? popularTracks[0]?.id;

  function toggleTrack(trackId: string) {
    playbackUpdate.mutate({
      trackId,
      isPlaying: trackId !== playback.activeTrackId || !playback.isPlaying,
    });
  }

  return (
    <View style={styles.screen}>
      <FlatList<ArtistEntry>
        data={entries}
        contentContainerStyle={{ paddingBottom: insets.bottom + 64 }}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <View style={styles.hero}>
              <Image style={StyleSheet.absoluteFill} source={IMAGE_ASSETS[artist.heroImageKey]} />
              <Text accessibilityRole="header" style={styles.artistName}>{artist.name}</Text>
            </View>

            <Text style={[styles.caption, styles.listeners]}>{artist.monthlyListenersLabel}</Text>
            <View style={styles.actions}>
              <ArtistActions artist={artist} />
              <MusicButton
                accessibilityLabel="Shuffle"
                accessibilityState={{ selected: playback.shuffleEnabled }}
                disabled={playbackUpdate.isPending}
                onPress={() => playbackUpdate.mutate({ shuffleEnabled: !playback.shuffleEnabled })}
                style={styles.shuffleButton}
              >
                <SymbolView name="shuffle" tintColor={playback.shuffleEnabled ? green : '#B3B3B3'} size={27} />
              </MusicButton>

              <MusicButton
                accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'}
                disabled={playbackUpdate.isPending || !activeTrackId}
                onPress={() => toggleTrack(activeTrackId)}
                style={styles.playButton}
              >
                <SymbolView name={playback.isPlaying ? 'pause.fill' : 'play.fill'} tintColor="black" size={20} />
              </MusicButton>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
              {artist.tabs.map((label, index) => {
                const isSelected = index === tabIndex;
                return (
                  <MusicButton
                    key={label}
                    accessibilityLabel={label}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => setTabIndex(index)}
                    style={[styles.tab, isSelected && styles.activeTab]}
                  >
                    <Text style={[styles.tabLabel, isSelected && styles.activeLabel]}>{label}</Text>
                  </MusicButton>
                );
              })}
            </ScrollView>

            {tabIndex === 0 && <Text accessibilityRole="header" style={styles.popular}>Popular</Text>}
          </>
        }
        renderItem={({ item }) => {
          if ('rank' in item) {
            const isActive = playback.activeTrackId === item.id;
            return (
              <View style={styles.trackRow}>
                <MusicButton
                  accessibilityLabel={item.title}
                  accessibilityState={{ selected: isActive }}
                  disabled={playbackUpdate.isPending}
                  onPress={() => toggleTrack(item.id)}
                  style={styles.trackButton}
                >
                  <Text style={styles.rank}>{item.rank}</Text>
                  <Image style={styles.artwork} source={IMAGE_ASSETS[item.imageKey]} />
                  <View style={styles.details}>
                    <Text style={[styles.title, isActive && styles.activeTrack]}>{item.title}</Text>
                    <View style={styles.trackInfo}>
                      {item.hasVideo && <SymbolView name="play.rectangle" tintColor="#B3B3B3" size={12} />}
                      <Text style={styles.caption}>
                        {item.hasVideo && 'Video • '}{item.playCountDisplay}
                      </Text>
                    </View>
                  </View>
                </MusicButton>
                <OverflowButton entry={item} />
              </View>
            );
          }

          return <ArtistCatalogRow entry={item} />;
        }}
      />
      {backButton}
    </View>
  );
}

function ArtistActions({ artist }: { artist: ArtistProfileResponse }) {
  const follow = useArtistFollow(artist);
  const preview = artist.clips[0];

  function openArtistMenu() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: artist.name,
        options: [artist.isFollowing ? 'Unfollow' : 'Follow', 'Cancel'],
        cancelButtonIndex: 1,
        userInterfaceStyle: 'dark',
      },
      (index) => {
        if (index === 0) {
          follow.mutate();
        }
      },
    );
  }

  return (
    <>
      <MusicButton
        accessibilityLabel="Clip preview"
        onPress={() => showClipPreview(preview)}
        disabled={!preview}
        style={styles.preview}
      >
        <Image style={styles.thumbnail} source={IMAGE_ASSETS[artist.clipPreviewImageKey]} />
      </MusicButton>
      <FollowButton artist={artist} />
      <MusicButton accessibilityLabel="Artist options" style={styles.artistMenu} onPress={openArtistMenu}>
        <SymbolView name="ellipsis" size={21} tintColor="white" />
      </MusicButton>
    </>
  );
}

function ArtistCatalogRow({ entry }: { entry: Exclude<ArtistEntry, ArtistPopularTrack> }) {
  if ('venue' in entry) {
    return (
      <View style={styles.catalogRow}>
        <View style={styles.eventDate}>
          <Text style={styles.caption}>{entry.monthShort}</Text>
          <Text style={styles.title}>{entry.dayOfMonth}</Text>
        </View>
        <View style={styles.details}>
          <Text style={styles.title}>{entry.title}</Text>
          <Text style={styles.caption}>{entry.subtitle}</Text>
        </View>
        <SaveButton entry={entry} />
      </View>
    );
  }

  if ('durationLabel' in entry) {
    return (
      <MusicButton accessibilityLabel={entry.title} style={styles.catalogRow} onPress={() => showClipPreview(entry)}>
        <Image style={styles.artwork} source={IMAGE_ASSETS[entry.imageKey]} />
        <View style={styles.details}>
          <Text style={styles.title}>{entry.title}</Text>
          <Text style={styles.caption}>{entry.durationLabel}</Text>
        </View>
      </MusicButton>
    );
  }

  return (
    <View style={styles.catalogRow}>
      <Image style={styles.artwork} source={IMAGE_ASSETS[entry.imageKey]} />
      <View style={styles.details}>
        <Text style={styles.title}>{entry.title}</Text>
        <Text style={styles.caption}>{entry.priceDisplay}</Text>
      </View>
    </View>
  );
}

function showClipPreview(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  backButton: {
    position: 'absolute', left: 10, width: 44, height: 44, justifyContent: 'center', alignItems: 'center',
  },
  hero: { aspectRatio: 393 / 318, justifyContent: 'flex-end' },
  artistName: {
    marginLeft: 15, marginBottom: 8, color: 'white', fontSize: 48, fontWeight: '800', letterSpacing: -2.2,
  },
  listeners: { marginHorizontal: 16, marginVertical: 8, lineHeight: 18, color: '#B8B8B8' },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  preview: {
    width: 32, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 7,
    borderCurve: 'continuous', borderWidth: 2, borderColor: '#A8A8A8', marginRight: 24,
  },
  thumbnail: { width: 24, height: 32, borderRadius: 4, borderCurve: 'continuous' },
  artistMenu: { marginLeft: 14, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  shuffleButton: {
    marginLeft: 'auto', marginRight: 10, width: 44, height: 44, justifyContent: 'center', alignItems: 'center',
  },
  playButton: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: green, alignItems: 'center', justifyContent: 'center',
  },
  tabRow: { paddingHorizontal: 16, gap: 24 },
  tab: { paddingTop: 10, paddingBottom: 7, borderBottomWidth: 2, borderColor: 'transparent' },
  activeTab: { borderColor: green },
  tabLabel: { fontSize: 16, letterSpacing: -0.2, lineHeight: 20, color: '#B3B3B3' },
  activeLabel: { color: 'white', fontWeight: '700' },
  popular: { color: 'white', fontSize: 20, letterSpacing: -0.5, lineHeight: 24, fontWeight: '700', margin: 16, marginTop: 20, marginBottom: 8 },
  trackRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 10 },
  trackButton: { flexDirection: 'row', flex: 1, alignItems: 'center', paddingVertical: 8 },
  rank: { width: 42, paddingLeft: 4, textAlign: 'center', fontSize: 13, color: 'white' },
  artwork: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  details: { flex: 1, marginLeft: 12, gap: 4 },
  title: { color: 'white', fontSize: 16, letterSpacing: -0.2, lineHeight: 20 },
  activeTrack: { color: green },
  trackInfo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  caption: { color: '#B3B3B3', fontSize: 13, letterSpacing: -0.22, lineHeight: 16, fontVariant: ['tabular-nums'] },
  catalogRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  eventDate: { alignItems: 'center', width: 48 },
});
