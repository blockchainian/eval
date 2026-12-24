import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { EventRow, FollowButton, styles as row, useLibraryMutation } from '@/components/library';
import { MoreButton, TrackMenu } from '@/components/track-menu';
import { fetchArtistProfile, toggleArtistFollow, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistPopularTrack, ArtistProfileResponse } from '@/types/music';

function preview(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

function ArtistHeader({ artist, play, shuffle }: {
  artist: ArtistProfileResponse;
  play: () => void;
  shuffle: () => void;
}) {
  const { top } = useSafeAreaInsets();
  const follow = useLibraryMutation(toggleArtistFollow);
  const { shuffleEnabled, isPlaying } = artist.playback;

  function showArtistMenu() {
    ActionSheetIOS.showActionSheetWithOptions({
      title: artist.name,
      options: ['Cancel', artist.isFollowing ? 'Unfollow' : 'Follow'],
      cancelButtonIndex: 0,
    }, (index) => {
      if (index === 1) {
        follow.mutate(artist.slug);
      }
    });
  }

  return (
    <>
      <View style={styles.hero}>
        <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
        <Button
          accessibilityLabel="Back"
          style={[styles.back, { top: Math.max(top - 13, 0) }]}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/search')}
        >
          <SymbolView name="chevron.left" size={16} tintColor="white" />
        </Button>
        <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
      </View>

      <Text style={[row.subtitle, styles.listeners]}>{artist.monthlyListenersLabel}</Text>
      <View style={styles.controls}>
        <Button accessibilityLabel="Preview clip" style={styles.thumbnail} onPress={() => preview(artist.clips[0])}>
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.preview} />
        </Button>
        <FollowButton artist={artist} />
        <MoreButton label={artist.name} onPress={showArtistMenu} />

        <View style={styles.spacer} />
        <Button accessibilityLabel="Shuffle" accessibilityState={{ selected: shuffleEnabled }}
          style={styles.shuffle} onPress={shuffle}>
          <SymbolView name="shuffle" size={24} tintColor={shuffleEnabled ? colors.accent : colors.textSecondary} />
        </Button>
        <Button accessibilityLabel={isPlaying ? 'Pause' : 'Play'} accessibilityState={{ selected: isPlaying }}
          style={styles.play} onPress={play}>
          <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={20} tintColor="black" />
        </Button>
      </View>
    </>
  );
}

function PopularTrack({ track, selected, onPlay }: {
  track: ArtistPopularTrack;
  selected: boolean;
  onPlay: () => void;
}) {
  return (
    <View style={styles.track}>
      <Button style={styles.song} accessibilityLabel={track.title} accessibilityState={{ selected }} onPress={onPlay}>
        <Text style={styles.rank}>{track.rank}</Text>
        <Image style={styles.cover} source={IMAGE_ASSETS[track.imageKey]} />
        <View style={row.details}>
          <Text style={[row.title, selected && styles.activeTitle]}>{track.title}</Text>
          <View style={styles.count}>
            {track.hasVideo && (
              <>
                <SymbolView name="play.rectangle" size={13} tintColor={colors.textSecondary} />
                <Text style={row.subtitle}>Video •</Text>
              </>
            )}
            <Text style={[row.subtitle, styles.numeric]}>{track.playCountDisplay}</Text>
            {track.isSaved && <SymbolView name="checkmark.circle.fill" size={14} tintColor={colors.accent} />}
          </View>
        </View>
      </Button>
      <TrackMenu track={track} />
    </View>
  );
}

function ArtistSection({ artist, section }: { artist: ArtistProfileResponse; section: string }) {
  switch (section) {
    case 'Events':
      return artist.events.map(event => <EventRow event={event} key={event.id} />);
    case 'Clips':
      return artist.clips.map(clip => (
        <Button key={clip.id} style={row.row} onPress={() => preview(clip)}>
          <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.cover} />
          <View style={row.details}>
            <Text style={row.title}>{clip.title}</Text>
            <Text style={row.subtitle}>{clip.durationLabel}</Text>
          </View>
        </Button>
      ));
    case 'Merch':
      return artist.merch.map(product => (
        <View key={product.id} style={row.row}>
          <Image source={IMAGE_ASSETS[product.imageKey]} style={styles.cover} />
          <View style={row.details}>
            <Text style={row.title}>{product.title}</Text>
            <Text style={row.subtitle}>{product.priceDisplay}</Text>
          </View>
        </View>
      ));
    default:
      return <Text accessibilityRole="header" style={styles.popular}>Popular</Text>;
  }
}

export default function ArtistProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [tab, setTab] = useState(0);
  const client = useQueryClient();
  const queryKey = ['catalog', 'artist', slug];
  const profile = useQuery({ queryKey, queryFn: () => fetchArtistProfile(slug) });
  const playback = useMutation({
    mutationFn: updatePlaybackState,
    scope: { id: 'playback' },
    onSuccess: (state) => {
      client.setQueryData<ArtistProfileResponse>(queryKey, previous =>
        previous && { ...previous, playback: state });
    },
    onError: () => Alert.alert('Unable to update playback'),
  });

  const artist = profile.data;
  if (!artist) {
    return profile.isError ? (
      <Button style={styles.error} onPress={() => profile.refetch()}>
        <Text style={row.title}>Unable to load artist profile. Tap to retry.</Text>
      </Button>
    ) : <ActivityIndicator style={styles.error} />;
  }

  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;
  function play(trackId: string) {
    playback.mutate({ trackId, isPlaying: activeTrackId !== trackId || !isPlaying });
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="never"
      data={tab === 0 ? artist.popularTracks : []}
      ListHeaderComponent={
        <>
          <ArtistHeader
            artist={artist}
            play={() => play(activeTrackId ?? artist.popularTracks[0].id)}
            shuffle={() => playback.mutate({ shuffleEnabled: !shuffleEnabled })}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {artist.tabs.map((label, index) => (
              <Button key={label} accessibilityRole="tab" accessibilityState={{ selected: index === tab }}
                onPress={() => setTab(index)} style={[styles.tab, index === tab && styles.selected]}>
                <Text style={[row.title, index === tab ? styles.current : styles.inactive]}>{label}</Text>
              </Button>
            ))}
          </ScrollView>

          <ArtistSection section={artist.tabs[tab]} artist={artist} />
        </>
      }
      renderItem={({ item }) => (
        <PopularTrack track={item} selected={item.id === activeTrackId} onPlay={() => play(item.id)} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111' },
  content: { paddingBottom: 120 },
  error: { marginTop: 120, alignSelf: 'center' },
  hero: { width: '100%', aspectRatio: 393 / 318, justifyContent: 'flex-end', padding: 16, paddingBottom: 9 },
  name: { color: 'white', fontSize: 48, fontWeight: '800', letterSpacing: -2 },
  back: { position: 'absolute', left: 9, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  numeric: { fontVariant: ['tabular-nums'] },
  listeners: { marginHorizontal: 16, marginVertical: 8, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 14 },
  spacer: { flex: 1 },
  thumbnail: {
    borderRadius: 7, borderCurve: 'continuous', borderWidth: 2, borderColor: '#aaa', padding: 2, marginRight: 10,
  },
  preview: { width: 24, height: 32, borderRadius: 3 },
  shuffle: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  tabs: { paddingHorizontal: 16, gap: 24 },
  tab: { minHeight: 40, justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent', paddingTop: 4 },
  selected: { borderColor: colors.accent },
  current: { fontWeight: '700', letterSpacing: -0.5 },
  inactive: { color: colors.textSecondary },
  popular: { fontSize: 20, lineHeight: 24, fontWeight: '700', letterSpacing: -0.6, marginTop: 20, marginLeft: 16, marginBottom: 8, color: 'white' },
  track: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10, minHeight: 64 },
  song: { flexDirection: 'row', flex: 1, alignItems: 'center' },
  rank: { color: 'white', width: 14, textAlign: 'center', marginRight: 12, fontSize: 13 },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  activeTitle: { color: colors.accent },
  count: { flexDirection: 'row', gap: 4, alignItems: 'center' },
});
