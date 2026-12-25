import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatalogActions, showCatalogActions } from '@/components/catalog/catalog-actions';
import { EventRow } from '@/components/catalog/event-row';
import { FollowButton } from '@/components/catalog/follow-button';
import { IconButton } from '@/components/ui/icon-button';
import { LoadStatus } from '@/components/ui/load-status';
import { TouchButton } from '@/components/ui/touch-button';
import { fetchArtistProfile, fetchPlaybackState, updatePlaybackState } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type {
  ArtistClip, ArtistEventItem, ArtistMerchItem, ArtistPopularTrack, ArtistProfileResponse,
} from '@/types/music';

interface ArtistProfileProps {
  slug: string;
  goBack: () => void;
}

export function ArtistProfile({ slug, goBack }: ArtistProfileProps) {
  const insets = useSafeAreaInsets();
  const artist = useQuery({ queryKey: ['artist', slug], queryFn: () => fetchArtistProfile(slug) });
  if (artist.data) {
    return <ArtistContent artist={artist.data} goBack={goBack} />;
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <BackButton goBack={goBack} />
      <LoadStatus
        message={artist.isError ? 'Unable to load artist profile.' : undefined}
        retry={() => void artist.refetch()}
      />
    </View>
  );
}

type ArtistSectionRow =
  | { type: 'track'; track: ArtistPopularTrack }
  | { type: 'clip'; clip: ArtistClip }
  | { type: 'event'; event: ArtistEventItem }
  | { type: 'merch'; merch: ArtistMerchItem };

function getSectionRows(artist: ArtistProfileResponse, tab: string | undefined): ArtistSectionRow[] {
  switch (tab) {
    case 'Music':
      return artist.popularTracks.map((track) => ({ type: 'track', track }));
    case 'Clips':
      return artist.clips.map((clip) => ({ type: 'clip', clip }));
    case 'Events':
      return artist.events.map((event) => ({ type: 'event', event }));
    case 'Merch':
      return artist.merch.map((merch) => ({ type: 'merch', merch }));
    default:
      return [];
  }
}

function showClipPreview(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

const playbackKey = ['playback'];

function ArtistContent({ artist, goBack }: { artist: ArtistProfileResponse; goBack: () => void }) {
  const [activeTab, setActiveTab] = useState(artist.tabs[0]);
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: playback } = useQuery({
    queryKey: playbackKey,
    queryFn: fetchPlaybackState,
    initialData: artist.playback,
  });
  const updatePlayback = useMutation({
    mutationFn: updatePlaybackState,
    onMutate: () => queryClient.cancelQueries({ queryKey: playbackKey }),
    onSuccess: (nextPlayback) => queryClient.setQueryData(playbackKey, nextPlayback),
    onError: () => Alert.alert('Couldn’t update playback', 'Please try again.'),
  });
  const firstTrack = artist.popularTracks[0];
  const previewClip = artist.clips[0];

  function togglePlayback() {
    const trackId = playback.activeTrackId ?? firstTrack?.id;
    if (trackId) {
      updatePlayback.mutate({ trackId, isPlaying: !playback.isPlaying });
    }
  }

  function selectTrack(trackId: string) {
    updatePlayback.mutate({
      trackId,
      isPlaying: !(playback.activeTrackId === trackId && playback.isPlaying),
    });
  }

  function renderSectionRow(row: ArtistSectionRow) {
    switch (row.type) {
      case 'track':
        return (
          <PopularTrackRow
            track={row.track}
            active={playback.activeTrackId === row.track.id}
            disabled={updatePlayback.isPending}
            selectTrack={() => selectTrack(row.track.id)}
          />
        );
      case 'clip':
        return (
          <TouchButton
            accessibilityLabel={row.clip.title}
            onPress={() => showClipPreview(row.clip)}
            style={styles.mediaRow}
          >
            <Image source={IMAGE_ASSETS[row.clip.imageKey]} style={styles.mediaCover} />
            <MediaCopy title={row.clip.title} subtitle={row.clip.durationLabel} />
          </TouchButton>
        );
      case 'event':
        return <EventRow event={row.event} />;
      case 'merch':
        return (
          <View style={styles.mediaRow}>
            <Image source={IMAGE_ASSETS[row.merch.imageKey]} style={styles.mediaCover} />
            <MediaCopy title={row.merch.title} subtitle={row.merch.priceDisplay} />
          </View>
        );
    }
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
      data={getSectionRows(artist, activeTab)}
      keyExtractor={(row) => {
        switch (row.type) {
          case 'track': return row.track.id;
          case 'clip': return row.clip.id;
          case 'event': return row.event.id;
          case 'merch': return row.merch.id;
        }
      }}
      renderItem={({ item: row }) => <View style={styles.sectionRow}>{renderSectionRow(row)}</View>}
      ListHeaderComponent={(
        <>
          <View style={styles.hero}>
            <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
            <View style={[styles.heroBack, { top: Math.max(0, insets.top - 16) }]}>
              <BackButton goBack={goBack} />
            </View>
            <Text accessibilityRole="header" style={styles.artistName}>{artist.name}</Text>
          </View>

          <View style={styles.profileDetails}>
            <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
            <View style={styles.actions}>
              {previewClip && (
                <TouchButton
                  accessibilityLabel={`Preview ${previewClip.title}`}
                  onPress={() => showClipPreview(previewClip)}
                  style={styles.previewButton}
                >
                  <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.preview} />
                </TouchButton>
              )}
              <FollowButton slug={artist.slug} isFollowing={artist.isFollowing} />
              <IconButton
                name="ellipsis" size={20} label={`More options for ${artist.name}`}
                onPress={() => showCatalogActions(artist.name, [
                  { label: 'View Events', run: () => setActiveTab('Events') },
                  { label: 'View Merch', run: () => setActiveTab('Merch') },
                ])}
              />
              <View style={styles.actionSpacer} />
              <IconButton
                name="shuffle" size={24} label="Shuffle"
                color={playback.shuffleEnabled ? colors.accent : colors.textSecondary}
                state={{ selected: playback.shuffleEnabled }}
                disabled={updatePlayback.isPending}
                onPress={() => updatePlayback.mutate({ shuffleEnabled: !playback.shuffleEnabled })}
              />
              <IconButton
                name={playback.isPlaying ? 'pause.fill' : 'play.fill'} size={21}
                label={playback.isPlaying ? 'Pause' : 'Play'} color="#080808"
                disabled={updatePlayback.isPending || (!playback.activeTrackId && !firstTrack)}
                onPress={togglePlayback} style={styles.playButton}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {artist.tabs.map((tab) => (
                <TouchButton
                  key={tab}
                  accessibilityRole="tab"
                  accessibilityLabel={tab}
                  accessibilityState={{ selected: tab === activeTab }}
                  onPress={() => setActiveTab(tab)}
                  style={[styles.tab, tab === activeTab && styles.activeTab]}
                >
                  <Text style={[styles.tabLabel, tab === activeTab && styles.activeTabLabel]}>{tab}</Text>
                </TouchButton>
              ))}
            </ScrollView>
          </View>

          {activeTab === 'Music' && <Text accessibilityRole="header" style={styles.sectionTitle}>Popular</Text>}
        </>
      )}
      ListEmptyComponent={<LoadStatus message="Nothing to show here yet." />}
    />
  );
}

function BackButton({ goBack }: { goBack: () => void }) {
  return <IconButton name="chevron.left" label="Back" size={18} onPress={goBack} style={styles.back} />;
}

function MediaCopy({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.mediaCopy}>
      <Text style={styles.mediaTitle}>{title}</Text>
      <Text style={styles.mediaSubtitle}>{subtitle}</Text>
    </View>
  );
}

function PopularTrackRow({
  track, active, disabled, selectTrack,
}: {
  track: ArtistPopularTrack;
  active: boolean;
  disabled: boolean;
  selectTrack: () => void;
}) {
  return (
    <View style={styles.mediaRow}>
      <TouchButton
        accessibilityLabel={track.title}
        accessibilityHint={`${track.playCountDisplay} plays`}
        accessibilityState={{ selected: active, disabled }}
        disabled={disabled}
        onPress={selectTrack}
        style={styles.trackButton}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.mediaCover} />
        <View style={styles.mediaCopy}>
          <Text style={[styles.mediaTitle, active && styles.activeTrack]}>{track.title}</Text>
          <View style={styles.trackDetails}>
            {track.hasVideo && (
              <SymbolView name="play.rectangle" size={13} tintColor={colors.textSecondary} />
            )}
            <Text style={styles.mediaSubtitle}>
              {track.hasVideo ? `Video • ${track.playCountDisplay}` : track.playCountDisplay}
            </Text>
            {track.isSaved && (
              <SymbolView name="checkmark.circle.fill" size={13} tintColor={colors.accent} accessibilityLabel="Saved" />
            )}
          </View>
        </View>
      </TouchButton>
      <CatalogActions id={track.id} title={track.title} isSaved={track.isSaved} showMenu />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  content: { paddingBottom: 104 },
  hero: { width: '100%', aspectRatio: 1179 / 954, justifyContent: 'flex-end' },
  heroBack: { position: 'absolute', left: 16 },
  back: { alignSelf: 'flex-start' },
  artistName: {
    fontSize: 48, fontWeight: '800', color: colors.textPrimary, letterSpacing: -1.2,
    paddingHorizontal: 16, paddingBottom: 10,
  },
  profileDetails: { paddingHorizontal: 16, paddingTop: 9 },
  listeners: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 9, gap: 12 },
  previewButton: { width: 44, height: 44, alignItems: 'flex-start', justifyContent: 'center' },
  preview: {
    width: 32, height: 40, borderColor: colors.textSecondary, borderWidth: 2,
    borderRadius: 8, borderCurve: 'continuous',
  },
  actionSpacer: { flex: 1 },
  playButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1ED860' },
  tabs: { gap: 24 },
  tab: { minHeight: 44, paddingTop: 10, paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: '#1ED860' },
  tabLabel: { color: colors.textSecondary, fontSize: 16, paddingBottom: 2 },
  activeTabLabel: { color: colors.textPrimary, fontWeight: '700' },
  sectionTitle: {
    marginHorizontal: 16, marginTop: 13, marginBottom: 9,
    color: colors.textPrimary, fontSize: 20, fontWeight: '700', letterSpacing: -0.35,
  },
  sectionRow: { paddingHorizontal: 16 },
  mediaRow: { minHeight: 64, paddingVertical: 8, alignItems: 'center', flexDirection: 'row' },
  trackButton: { flex: 1, alignItems: 'center', flexDirection: 'row' },
  rank: { width: 26, paddingLeft: 3, color: colors.textPrimary, fontSize: 13, fontVariant: ['tabular-nums'] },
  mediaCover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  mediaCopy: { flex: 1, marginLeft: 12, gap: 5 },
  mediaTitle: { color: colors.textPrimary, fontSize: 16 },
  activeTrack: { color: '#1ED860' },
  trackDetails: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  mediaSubtitle: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
});
