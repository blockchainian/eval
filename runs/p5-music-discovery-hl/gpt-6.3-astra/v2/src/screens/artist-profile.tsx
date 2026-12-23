import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, EventRow, LoadState } from '@/components/controls';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';
import { ArtistHeader } from './artist-header';
import { ArtistTrack } from './artist-track';

type ArtistEntry = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;

function getEntries(artist: ArtistProfileResponse, section: string): ArtistEntry[] {
  const [music, clips, events, merch] = artist.tabs;
  switch (section) {
    case music:
      return artist.popularTracks;
    case clips:
      return artist.clips;
    case events:
      return artist.events;
    case merch:
      return artist.merch;
    default:
      return [];
  }
}

export default function ArtistProfile() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { top } = useSafeAreaInsets();
  const client = useQueryClient();
  const [selectedTab, setSelectedTab] = useState<string>();
  const queryKey = ['artist', slug];
  const {
    data: artist,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => fetchArtistProfile(slug),
  });

  const playback = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: () => client.invalidateQueries({ queryKey }),
    onError: (failure) => Alert.alert('Playback failed', failure.message),
  });

  function renderEntry({ item }: { item: ArtistEntry }) {
    if ('rank' in item) {
      const active = artist?.playback.activeTrackId === item.id;
      return (
        <ArtistTrack
          track={item}
          active={active}
          disabled={playback.isPending}
          onSelect={() =>
            playback.mutate({
              trackId: item.id,
              isPlaying: !active || !artist?.playback.isPlaying,
            })
          }
        />
      );
    }

    if ('venue' in item) {
      return <EventRow event={item} />;
    }

    return (
      <View style={styles.row}>
        <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
        <View style={styles.description}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.info}>
            {'durationLabel' in item ? item.durationLabel : item.priceDisplay}
          </Text>
        </View>
      </View>
    );
  }

  const section = selectedTab ?? artist?.tabs[0] ?? '';

  return (
    <View style={styles.screen}>
      {artist ? (
        <FlatList<ArtistEntry>
          data={getEntries(artist, section)}
          contentContainerStyle={styles.content}
          contentInsetAdjustmentBehavior="never"
          ListHeaderComponent={
            <ArtistHeader
              artist={artist}
              section={section}
              onChangeSection={setSelectedTab}
              onPlayback={playback.mutate}
              updating={playback.isPending}
            />
          }
          renderItem={renderEntry}
          keyExtractor={(entry) => entry.id}
        />
      ) : (
        <View style={{ paddingTop: top }}>
          <LoadState error={error} retry={refetch} />
        </View>
      )}

      <Button
        accessibilityLabel="Back"
        style={[styles.back, { top: Math.max(44, top - 12) }]}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/search');
          }
        }}
      >
        <SymbolView name="chevron.left" size={16} tintColor="white" weight="regular" />
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  content: { paddingBottom: 120 },
  back: {
    position: 'absolute',
    left: 9,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  cover: { width: 64, height: 64, borderRadius: 6, borderCurve: 'continuous' },
  description: { flex: 1, gap: 4 },
  title: { color: 'white', fontSize: 16 },
  info: { color: '#B3B3B3', fontSize: 13 },
});
