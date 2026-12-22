import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, MusicButton, MusicIcon, RequestError, showMusicMenu } from '@/components/ui/music-controls';
import { EventRow, FollowButton, useCatalogToggle } from '@/features/discovery/catalog-actions';
import { fetchArtistProfile, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistPopularTrack, ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

const activeGreen = '#1ED860';

function previewClip(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

function PopularTrackRow({ track, active, playing, pending, selectTrack }: {
  track: ArtistPopularTrack;
  active: boolean;
  playing: boolean;
  pending: boolean;
  selectTrack: () => void;
}) {
  const saved = useCatalogToggle('saved', track.id);
  return (
    <View style={styles.track}>
      <MusicButton
        style={styles.trackPressable}
        accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${track.title}`}
        accessibilityState={{ selected: active, disabled: pending }}
        disabled={pending}
        onPress={selectTrack}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />
        <View style={styles.rowCopy}>
          <Text style={[styles.rowTitle, active && styles.activeTrack]}>{track.title}</Text>
          <View style={styles.trackDetails}>
            {track.hasVideo && <MusicIcon name="play.rectangle" size={13} color={colors.textSecondary} />}
            <Text style={styles.count}>{track.hasVideo ? 'Video • ' : ''}{track.playCountDisplay}</Text>
            {track.isSaved && (
              <View accessible accessibilityLabel="Saved to Library">
                <MusicIcon name="checkmark.circle.fill" color={activeGreen} size={13} />
              </View>
            )}
          </View>
        </View>
      </MusicButton>
      <IconButton
        icon="ellipsis"
        color={colors.textSecondary}
        label={`More options for ${track.title}`}
        disabled={saved.pending}
        onPress={() => showMusicMenu(track.title, [{
          label: track.isSaved ? 'Remove from Library' : 'Save to Library',
          run: () => saved.toggle(!track.isSaved),
        }])}
      />
    </View>
  );
}

function ArtistSections({ artist, tab }: { artist: ArtistProfileResponse; tab: string }) {
  switch (tab) {
    case 'Clips':
      return artist.clips.map((clip) => (
        <MusicButton key={clip.id} style={styles.mediaRow} onPress={() => previewClip(clip)}>
          <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.cover} />
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>{clip.title}</Text>
            <Text style={styles.count}>{clip.durationLabel}</Text>
          </View>
        </MusicButton>
      ));
    case 'Events':
      return artist.events.map((event) => <EventRow key={event.id} event={event} />);
    case 'Merch':
      return artist.merch.map((merch) => (
        <View key={merch.id} style={styles.mediaRow}>
          <Image source={IMAGE_ASSETS[merch.imageKey]} style={styles.cover} />
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>{merch.title}</Text>
            <Text style={styles.count}>{merch.priceDisplay}</Text>
          </View>
        </View>
      ));
    default:
      return null;
  }
}

export default function ArtistProfile({ slug, goBack }: { slug: string; goBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<string>();
  const queryClient = useQueryClient();
  const artistKey = ['artist', slug];
  const playbackKey = ['playback'];
  const profile = useQuery({ queryKey: artistKey, queryFn: () => fetchArtistProfile(slug) });
  const playback = useMutation({
    mutationKey: playbackKey,
    mutationFn: updatePlaybackState,
    onSuccess: async (state) => {
      await queryClient.cancelQueries({ queryKey: ['artist'] });
      queryClient.setQueriesData<ArtistProfileResponse>({ queryKey: ['artist'] }, (current) =>
        current && { ...current, playback: state },
      );
      await queryClient.invalidateQueries({ queryKey: ['artist'] });
    },
    onError: () => Alert.alert('Couldn’t update playback', 'Please try again.'),
  });
  const artist = profile.data;

  function changePlayback(update: PlaybackUpdateInput) {
    if (!queryClient.isMutating({ mutationKey: playbackKey })) {
      playback.mutate(update);
    }
  }

  if (!artist) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <IconButton icon="chevron.left" label="Back" onPress={goBack} />
        {profile.isError
          ? <RequestError message="Unable to load artist profile." retry={() => void profile.refetch()} />
          : <ActivityIndicator color={colors.accent} />}
      </View>
    );
  }

  const tab = selectedTab ?? artist.tabs[0];
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;
  const leadClip = artist.clips[0];
  const startingTrack = activeTrackId ?? artist.popularTracks[0]?.id;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={tab === 'Music' ? artist.popularTracks : []}
      keyExtractor={(track) => track.id}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <>
          <View style={styles.hero}>
            <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
            <Text accessibilityRole="header" style={styles.artistName}>{artist.name}</Text>
            <View style={[styles.back, { top: insets.top - 3 }]}>
              <IconButton icon="chevron.left" label="Back" onPress={goBack} />
            </View>
          </View>

          <View style={styles.artistDetails}>
            <Text style={styles.count}>{artist.monthlyListenersLabel}</Text>
            <View style={styles.actions}>
              {leadClip && (
                <MusicButton accessibilityLabel="Preview clip" style={styles.preview} onPress={() => previewClip(leadClip)}>
                  <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.previewCover} />
                </MusicButton>
              )}
              <FollowButton slug={slug} following={artist.isFollowing} />
              <IconButton icon="ellipsis" label="Artist options" onPress={() => showMusicMenu(artist.name, [
                { label: 'View Clips', run: () => setSelectedTab('Clips') },
                { label: 'View Events', run: () => setSelectedTab('Events') },
              ])} />
              <View style={styles.actionSpacer} />
              <IconButton
                icon="shuffle"
                label="Shuffle"
                color={shuffleEnabled ? activeGreen : colors.textSecondary}
                size={25}
                accessibilityState={{ selected: shuffleEnabled, disabled: playback.isPending }}
                disabled={playback.isPending}
                onPress={() => changePlayback({ shuffleEnabled: !shuffleEnabled })}
              />
              <MusicButton
                style={styles.play}
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                disabled={!startingTrack || playback.isPending}
                onPress={() => changePlayback({ trackId: startingTrack, isPlaying: !isPlaying })}
              >
                <MusicIcon name={isPlaying ? 'pause.fill' : 'play.fill'} color="#0c0c0c" size={23} />
              </MusicButton>
            </View>
          </View>

          <ScrollView horizontal accessibilityRole="tablist" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {artist.tabs.map((label) => (
              <MusicButton
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: label === tab }}
                onPress={() => setSelectedTab(label)}
                style={[styles.tab, label === tab && styles.tabSelected]}
              >
                <Text style={[styles.tabLabel, label === tab && styles.tabLabelSelected]}>{label}</Text>
              </MusicButton>
            ))}
          </ScrollView>
          {tab === 'Music' && <Text accessibilityRole="header" style={styles.popular}>Popular</Text>}
        </>
      }
      ListEmptyComponent={<View style={styles.section}><ArtistSections artist={artist} tab={tab} /></View>}
      renderItem={({ item }) => (
        <PopularTrackRow
          track={item}
          active={item.id === activeTrackId}
          playing={item.id === activeTrackId && isPlaying}
          pending={playback.isPending}
          selectTrack={() => changePlayback({ trackId: item.id, isPlaying: item.id !== activeTrackId || !isPlaying })}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121212' },
  content: { paddingBottom: 105 },
  hero: { aspectRatio: 1179 / 954, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 10 },
  back: { position: 'absolute', left: 9 },
  artistName: { color: '#fff', fontSize: 48, fontWeight: '900', letterSpacing: -1.5 },
  artistDetails: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  count: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 },
  actionSpacer: { flex: 1 },
  preview: { width: 44, minHeight: 44, justifyContent: 'center', marginRight: 4 },
  previewCover: {
    width: 32, height: 40, borderWidth: 2, borderColor: colors.textSecondary, borderRadius: 7, borderCurve: 'continuous',
  },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: activeGreen, alignItems: 'center', justifyContent: 'center' },
  tabs: { paddingHorizontal: 16, gap: 22, marginTop: 4 },
  tab: { minHeight: 44, justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
  tabSelected: { borderColor: activeGreen },
  tabLabel: { color: colors.textSecondary, fontSize: 16 },
  tabLabelSelected: { color: '#fff', fontWeight: '700' },
  popular: { color: '#fff', fontSize: 20, fontWeight: '800', marginHorizontal: 16, marginTop: 20, marginBottom: 7 },
  section: { paddingHorizontal: 16, paddingTop: 12 },
  track: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 64 },
  trackPressable: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  rank: { color: '#fff', fontSize: 13, minWidth: 14, textAlign: 'center', fontVariant: ['tabular-nums'] },
  cover: { width: 48, height: 48, borderRadius: 5, borderCurve: 'continuous' },
  rowCopy: { flex: 1, gap: 4, paddingVertical: 4 },
  rowTitle: { color: '#fff', fontSize: 16 },
  activeTrack: { color: activeGreen },
  trackDetails: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  mediaRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
