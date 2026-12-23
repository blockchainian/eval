import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/controls';
import { useSaveItem } from '@/lib/api/library';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { ArtistPopularTrack } from '@/types/music';

interface ArtistTrackProps {
  track: ArtistPopularTrack;
  active: boolean;
  onSelect: () => void;
  disabled: boolean;
}

export function ArtistTrack({ track, active, onSelect, disabled }: ArtistTrackProps) {
  const saveItem = useSaveItem();

  function openMenu() {
    const action = track.isSaved ? 'Remove from Library' : 'Save to Library';
    ActionSheetIOS.showActionSheetWithOptions(
      { title: track.title, options: [action, 'Cancel'], cancelButtonIndex: 1 },
      (index) => {
        if (index === 0) {
          saveItem(track.id, !track.isSaved);
        }
      },
    );
  }

  return (
    <View style={styles.row}>
      <Button
        style={styles.track}
        accessibilityLabel={track.title}
        accessibilityState={{ selected: active, disabled }}
        disabled={disabled}
        onPress={onSelect}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />
        <View style={styles.details}>
          <Text style={[styles.title, active && styles.active]}>{track.title}</Text>
          <View style={styles.stats}>
            {track.hasVideo && <SymbolView name="play.rectangle" size={12} tintColor="#B3B3B3" />}
            <Text style={styles.count}>
              {track.hasVideo && 'Video • '}
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
        {track.isSaved && <SymbolView name="checkmark.circle.fill" size={18} tintColor="#1ED860" />}
      </Button>

      <Button
        style={styles.menu}
        accessibilityLabel={`More options for ${track.title}`}
        accessibilityState={{ selected: track.isSaved }}
        onPress={openMenu}
      >
        <SymbolView name="ellipsis" size={18} tintColor="#898989" />
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rank: {
    minWidth: 14,
    color: 'white',
    textAlign: 'center',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  details: { flex: 1, gap: 4 },
  title: { color: 'white', fontSize: 16, lineHeight: 20 },
  active: { color: '#1ED860' },
  stats: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
    color: '#B3B3B3',
  },
  menu: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
