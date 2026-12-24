import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow, SaveMenu } from '@/components/library-controls';
import { Action } from '@/components/ui/action';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { ArtistBackButton, ArtistHeader } from '@/screens/artist-header';
import { colors } from '@/theme';
import type { ArtistClip, ArtistEventItem, ArtistMerchItem, ArtistPopularTrack, ArtistProfileResponse } from '@/types/music';

type ArtistEntry = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;
type PlaybackAction = 'play' | 'shuffle' | ArtistPopularTrack;

function useArtistPlayback(artist: ArtistProfileResponse) {
  const client = useQueryClient();
  const queryKey = ['artist', artist.slug];

  return useMutation({
    scope: { id: 'playback' },
    mutationFn: (action: PlaybackAction) => {
      const { playback, popularTracks } = client.getQueryData<ArtistProfileResponse>(queryKey) ?? artist;
      if (action === 'shuffle') {
        return updatePlaybackState({ shuffleEnabled: !playback.shuffleEnabled });
      }

      const trackId = action === 'play' ? playback.activeTrackId ?? popularTracks[0]?.id : action.id;
      return updatePlaybackState({
        trackId,
        isPlaying: trackId !== playback.activeTrackId || !playback.isPlaying,
      });
    },
    onSuccess: () => client.invalidateQueries({ queryKey }),
    onError: () => Alert.alert('Unable to update playback.'),
  });
}

interface TrackProps {
  track: ArtistPopularTrack;
  playing: boolean;
  onPlay: () => void;
}

function TrackRow({ track, playing, onPlay }: TrackProps) {
  return (
    <View style={styles.trackRow}>
      <Action
        label={track.title}
        accessibilityState={{ selected: playing }}
        accessibilityValue={{ text: `${track.rank}, ${track.playCountDisplay} plays` }}
        style={styles.track}
        onPress={onPlay}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image style={styles.cover} source={IMAGE_ASSETS[track.imageKey]} />
        <View style={styles.details}>
          <Text style={[styles.title, playing && styles.activeTrack]}>{track.title}</Text>
          <View style={styles.count}>
            {track.hasVideo && <SymbolView name="play.rectangle" size={14} tintColor={colors.textSecondary} />}
            <Text style={styles.subtitle}>{track.hasVideo && 'Video • '}{track.playCountDisplay}</Text>
          </View>
        </View>
      </Action>
      <SaveMenu entry={track} />
    </View>
  );
}

function ArtistContent({ artist }: { artist: ArtistProfileResponse }) {
  const { bottom } = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState(artist.tabs[0]);
  const { mutate } = useArtistPlayback(artist);
  const sections: Record<string, ArtistEntry[]> = {
    Music: artist.popularTracks,
    Clips: artist.clips,
    Events: artist.events,
    Merch: artist.merch,
  };

  function renderEntry({ item: entry }: { item: ArtistEntry }) {
    if ('rank' in entry) {
      return (
        <TrackRow
          track={entry}
          playing={artist.playback.isPlaying && artist.playback.activeTrackId === entry.id}
          onPlay={() => mutate(entry)}
        />
      );
    }

    if ('venue' in entry) {
      return <View style={styles.event}><EventRow event={entry} /></View>;
    }

    return (
      <View style={styles.product}>
        <Image style={styles.cover} source={IMAGE_ASSETS[entry.imageKey]} />
        <View style={styles.details}>
          <Text style={styles.title}>{entry.title}</Text>
          <Text style={styles.subtitle}>{'priceDisplay' in entry ? entry.priceDisplay : entry.durationLabel}</Text>
        </View>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: bottom + 65 }}
      data={sections[activeTab]}
      renderItem={renderEntry}
      keyExtractor={entry => entry.id}
      ListHeaderComponent={
        <>
          <ArtistHeader
            artist={artist}
            onTogglePlay={() => mutate('play')}
            onToggleShuffle={() => mutate('shuffle')}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {artist.tabs.map(tab => {
              const selected = tab === activeTab;
              return (
                <Action
                  key={tab}
                  label={tab}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={[styles.tab, selected && styles.activeTab]}
                  onPress={() => setActiveTab(tab)}
                >
                  <Text style={[styles.tabLabel, selected && styles.selectedLabel]}>{tab}</Text>
                </Action>
              );
            })}
          </ScrollView>

          {activeTab === 'Music' && <Text accessibilityRole="header" style={styles.heading}>Popular</Text>}
        </>
      }
    />
  );
}

export default function ArtistProfile({ slug }: { slug: string }) {
  const { data: artist, isError } = useQuery({
    queryKey: ['artist', slug],
    queryFn: () => fetchArtistProfile(slug),
  });

  if (artist) {
    return <ArtistContent key={artist.id} artist={artist} />;
  }

  return (
    <View style={[styles.screen, styles.status]}>
      <ArtistBackButton />
      {isError ? <Text style={styles.subtitle}>Unable to load artist profile.</Text> : <ActivityIndicator color="white" />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  status: { alignItems: 'center', justifyContent: 'center' },
  tabs: {
    flexGrow: 1,
    gap: 24,
    paddingHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#393939',
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  activeTab: { borderBottomColor: colors.accent },
  tabLabel: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  selectedLabel: { color: colors.textPrimary, fontWeight: '700' },
  heading: { marginHorizontal: 16, marginVertical: 8, fontSize: 20, color: colors.textPrimary, fontWeight: '700' },
  trackRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  track: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center' },
  rank: { minWidth: 44, textAlign: 'center', fontSize: 15, color: colors.textPrimary },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  details: { flex: 1, marginHorizontal: 12, gap: 3 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '500' },
  activeTrack: { color: colors.accent },
  count: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  subtitle: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'], flexShrink: 1 },
  event: { paddingHorizontal: 16 },
  product: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
});
