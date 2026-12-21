import { Image } from 'expo-image';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Control, Icon, IconButton } from '@/components/ui/controls';
import { saveAction, showMenu } from '@/features/discovery/catalog-actions';
import { EventRow, rowStyles } from '@/features/discovery/catalog-row';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

type Track = ArtistProfileResponse['popularTracks'][number];

export type ArtistEntry =
  | { kind: 'track'; item: Track }
  | { kind: 'clip'; item: ArtistClip }
  | { kind: 'event'; item: ArtistProfileResponse['events'][number] }
  | { kind: 'merch'; item: ArtistProfileResponse['merch'][number] };

export function getArtistEntries(artist: ArtistProfileResponse, tab: string): ArtistEntry[] {
  switch (tab) {
    case 'Music': return artist.popularTracks.map((item) => ({ kind: 'track', item }));
    case 'Clips': return artist.clips.map((item) => ({ kind: 'clip', item }));
    case 'Events': return artist.events.map((item) => ({ kind: 'event', item }));
    case 'Merch': return artist.merch.map((item) => ({ kind: 'merch', item }));
    default: return [];
  }
}

export function previewClip(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

export function ArtistSectionRow({
  entry, artist, save, play,
}: { entry: ArtistEntry; artist: ArtistProfileResponse; save: (id: string) => void; play: (update: PlaybackUpdateInput) => void }) {
  if (entry.kind === 'event') {
    return <EventRow event={entry.item} onSave={() => save(entry.item.id)} />;
  }

  if (entry.kind === 'track') {
    const track = entry.item;
    const active = artist.playback.activeTrackId === track.id;
    const playing = active && artist.playback.isPlaying;

    return (
      <View style={[rowStyles.row, styles.trackRow]}>
        <Control
          accessibilityLabel={track.title}
          accessibilityState={{ selected: active }}
          accessibilityHint={playing ? 'Pause track' : 'Play track'}
          onPress={() => play({ trackId: track.id, isPlaying: !playing })}
          style={styles.trackTarget}
        >
          <Text style={styles.rank}>{track.rank}</Text>
          <Image source={IMAGE_ASSETS[track.imageKey]} style={[rowStyles.artwork, styles.cover]} />
          <View style={[rowStyles.copy, styles.trackCopy]}>
            <Text style={[rowStyles.title, active && styles.active]}>{track.title}</Text>
            <View style={styles.metadata}>
              {track.hasVideo && <Icon name="play.rectangle" size={13} color={colors.textSecondary} />}
              <Text style={rowStyles.subtitle}>{track.hasVideo ? 'Video • ' : ''}{track.playCountDisplay}</Text>
            </View>
          </View>
        </Control>
        <IconButton name="ellipsis" size={20} color="#818181" label={`More options for ${track.title}`} onPress={() => showMenu(track.title, [
          saveAction(track.isSaved, () => save(track.id)),
        ])} />
      </View>
    );
  }

  const { item } = entry;
  const content = (
    <>
      <Image source={IMAGE_ASSETS[item.imageKey]} style={[rowStyles.artwork, styles.cover]} />
      <View style={rowStyles.copy}>
        <Text style={rowStyles.title}>{item.title}</Text>
        <Text style={rowStyles.subtitle}>{entry.kind === 'clip' ? entry.item.durationLabel : entry.item.priceDisplay}</Text>
      </View>
    </>
  );

  return entry.kind === 'clip'
    ? <Control style={rowStyles.row} onPress={() => previewClip(entry.item)}>{content}</Control>
    : <View style={rowStyles.row}>{content}</View>;
}

const styles = StyleSheet.create({
  trackRow: { paddingRight: 10 },
  trackTarget: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  rank: { width: 26, paddingLeft: 3, color: colors.textPrimary, fontSize: 13, fontVariant: ['tabular-nums'] },
  cover: { borderRadius: 4, borderCurve: 'continuous' },
  trackCopy: { gap: 6 },
  metadata: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  active: { color: '#1ED860' },
});
