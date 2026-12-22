import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Share, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Action, EventRow, Follow, Overflow } from '@/components/catalog';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type {
  ArtistClip, ArtistEventItem, ArtistMerchItem, ArtistPopularTrack, ArtistProfileResponse,
} from '@/types/music';

const green = '#1ED860';
const muted = '#B3B3B3';

function ArtistBack() {
  const { top } = useSafeAreaInsets();
  function goBack() {
    if (router.canDismiss()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  return (
    <Action label="Back" onPress={goBack} style={{ ...styles.back, top }}>
      <SymbolView name="chevron.left" tintColor="white" size={23} weight="semibold" />
    </Action>
  );
}

function ArtistHero({ artist }: { artist: ArtistProfileResponse }) {
  return (
    <View style={styles.hero}>
      <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['#11111100', '#111111']} style={styles.fade} />
      <ArtistBack />
      <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
    </View>
  );
}

function ArtistActions({ artist }: { artist: ArtistProfileResponse }) {
  const clip = artist.clips[0];
  function openMenu() {
    Alert.alert(artist.name, undefined, [
      {
        text: 'Share',
        onPress: () => {
          Share.share({ message: artist.name, url: 'p5music://search/artist/' + artist.slug })
            .catch(() => Alert.alert('Unable to share artist.'));
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.artistActions}>
      <Action
        label="Preview clip"
        disabled={!clip}
        onPress={() => Alert.alert(clip.title, clip.durationLabel)}
        style={styles.clipFrame}
      >
        <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.preview} />
      </Action>

      <Follow slug={artist.slug} following={artist.isFollowing} />
      <Action label={'More options for ' + artist.name} onPress={openMenu} style={styles.icon}>
        <SymbolView name="ellipsis" size={21} tintColor={muted} />
      </Action>
    </View>
  );
}

type ArtistEntry = ArtistPopularTrack | ArtistEventItem | ArtistClip | ArtistMerchItem;

function ArtistContent({ artist }: { artist: ArtistProfileResponse }) {
  const { bottom } = useSafeAreaInsets();
  const [section, setSection] = useState(artist.tabs[0]);
  const client = useQueryClient();
  const { isPlaying, activeTrackId, shuffleEnabled } = artist.playback;
  const { mutate, isPending } = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: async (playback) => {
      const queryKey = ['artist', artist.slug];
      client.setQueryData<ArtistProfileResponse>(queryKey, (profile) =>
        profile && { ...profile, playback },
      );
      if (client.isFetching({ queryKey })) {
        await client.invalidateQueries({ queryKey });
      }
    },
    onError: () => Alert.alert('Unable to update playback.'),
  });

  function toggleTrack(trackId: string) {
    mutate({ trackId, isPlaying: trackId !== activeTrackId || !isPlaying });
  }

  function renderEntry({ item }: { item: ArtistEntry }) {
    if ('monthShort' in item) {
      return <View style={styles.event}><EventRow event={item} /></View>;
    }
    if (!('rank' in item)) {
      return (
        <View style={styles.row}>
          <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
          <View style={styles.details}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.caption}>
              {'priceDisplay' in item ? item.priceDisplay : item.durationLabel}
            </Text>
          </View>
        </View>
      );
    }

    const playing = isPlaying && item.id === activeTrackId;
    return (
      <View style={styles.row}>
        <Action
          label={item.title}
          selected={playing}
          disabled={isPending}
          onPress={() => toggleTrack(item.id)}
          style={styles.track}
        >
          <Text style={styles.rank}>{item.rank}</Text>
          <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
          <View style={styles.details}>
            <Text style={[styles.title, playing && styles.active]}>{item.title}</Text>
            <View style={styles.count}>
              {item.hasVideo && <SymbolView name="play.rectangle" tintColor={muted} size={14} />}
              <Text style={styles.caption}>{item.hasVideo ? 'Video • ' : ''}{item.playCountDisplay}</Text>
            </View>
          </View>
        </Action>
        <Overflow entry={item} />
      </View>
    );
  }

  const sections: Record<string, ArtistEntry[]> = {
    Music: artist.popularTracks,
    Clips: artist.clips,
    Events: artist.events,
    Merch: artist.merch,
  };
  const currentId = activeTrackId ?? artist.popularTracks[0]?.id;

  return (
    <FlatList<ArtistEntry>
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: bottom + 64 }}
      contentInsetAdjustmentBehavior="never"
      data={sections[section]}
      renderItem={renderEntry}
      ListHeaderComponent={
        <>
          <ArtistHero artist={artist} />
          <Text style={[styles.caption, styles.listeners]}>{artist.monthlyListenersLabel}</Text>

          <View style={styles.actions}>
            <ArtistActions artist={artist} />
            <Action
              label="Shuffle"
              selected={shuffleEnabled}
              disabled={isPending}
              onPress={() => mutate({ shuffleEnabled: !shuffleEnabled })}
              style={styles.icon}
            >
              <SymbolView name="shuffle" size={24} tintColor={shuffleEnabled ? green : muted} />
            </Action>
            <Action
              label={isPlaying ? 'Pause' : 'Play'}
              disabled={isPending || !currentId}
              onPress={() => toggleTrack(currentId)}
              style={styles.play}
            >
              <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={22} tintColor="black" />
            </Action>
          </View>

          <View style={styles.tabs}>
            {artist.tabs.map((tab) => (
              <Action key={tab} label={tab} selected={section === tab} onPress={() => setSection(tab)}
                style={styles.tab}>
                <Text style={[styles.tabText, section === tab && styles.selectedTab]}>{tab}</Text>
              </Action>
            ))}
          </View>
          {section === 'Music' && <Text accessibilityRole="header" style={styles.heading}>Popular</Text>}
        </>
      }
    />
  );
}

export default function ArtistProfile() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: artist, error } = useQuery({
    queryKey: ['artist', slug],
    queryFn: () => fetchArtistProfile(slug),
  });
  if (artist) {
    return <ArtistContent key={slug} artist={artist} />;
  }

  return (
    <View style={[styles.screen, styles.status]}>
      <ArtistBack />
      {error ? <Text style={styles.caption}>Unable to load artist profile.</Text> : <ActivityIndicator />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  status: { alignItems: 'center', justifyContent: 'center' },
  hero: { minHeight: 318, justifyContent: 'flex-end' },
  fade: { ...StyleSheet.absoluteFill, top: '48%' },
  back: {
    position: 'absolute', left: 6, width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  name: { fontSize: 52, fontWeight: '900', color: 'white', marginHorizontal: 16, letterSpacing: -1.6 },
  caption: { fontSize: 13, color: muted, fontVariant: ['tabular-nums'] },
  listeners: { marginHorizontal: 16, marginVertical: 10, fontSize: 14 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 },
  artistActions: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 16 },
  clipFrame: {
    borderRadius: 5, borderCurve: 'continuous', borderColor: muted, borderWidth: 2, padding: 2,
  },
  preview: { width: 24, height: 32, borderRadius: 2, borderCurve: 'continuous' },
  icon: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 49, height: 49, borderRadius: 25, borderCurve: 'continuous',
    backgroundColor: green, alignItems: 'center', justifyContent: 'center',
  },
  tabs: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, columnGap: 24,
    marginTop: 8, borderBottomColor: '#252525', borderBottomWidth: 1,
  },
  tab: { minWidth: 38, minHeight: 44, justifyContent: 'flex-end' },
  tabText: {
    color: muted, fontSize: 14, fontWeight: '600', paddingVertical: 12,
    borderBottomWidth: 3, borderBottomColor: 'transparent',
  },
  selectedTab: { color: 'white', fontWeight: '700', borderBottomColor: green },
  heading: { marginHorizontal: 16, marginTop: 20, marginBottom: 8, color: 'white', fontWeight: '700', fontSize: 20 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 12, paddingHorizontal: 16 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rank: { width: 16, color: 'white', textAlign: 'center', fontSize: 14 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  details: { flex: 1, gap: 4 },
  title: { color: 'white', fontSize: 16, fontWeight: '500' },
  active: { color: green },
  event: { paddingHorizontal: 16 },
  count: { flexDirection: 'row', gap: 4, alignItems: 'center' },
});
