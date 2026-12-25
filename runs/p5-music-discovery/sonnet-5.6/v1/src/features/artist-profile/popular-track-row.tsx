import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { OverflowButton } from '@/components/ui/overflow-button';
import { useSaveItem } from '@/hooks/use-save-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/show-action-menu';
import { colors } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  isPlaying: boolean;
  onSelectTrack: (trackId: string) => void;
}

export function PopularTrackRow({ track, isActive, isPlaying, onSelectTrack }: PopularTrackRowProps) {
  const saveItem = useSaveItem();
  const playbackStatus = isPlaying ? 'Playing' : 'Paused';

  function openTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => saveItem.mutate({ itemId: track.id, saved: !track.isSaved }),
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={track.title}
        accessibilityState={{ selected: isActive }}
        accessibilityValue={isActive ? { text: playbackStatus } : undefined}
        onPress={() => onSelectTrack(track.id)}
        style={styles.track}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />

        <View style={styles.details}>
          <Text numberOfLines={1} style={[styles.title, isActive && styles.activeTitle]}>
            {track.title}
          </Text>
          <View style={styles.meta}>
            {track.hasVideo && (
              <>
                <SymbolView name="play.rectangle" tintColor={colors.textSecondary} size={13} />
                <Text style={styles.metaText}>Video •</Text>
              </>
            )}
            <Text style={[styles.metaText, styles.playCount]}>{track.playCountDisplay}</Text>
          </View>
        </View>
      </HapticPressable>

      <OverflowButton accessibilityLabel={`More options for ${track.title}`} onPress={openTrackMenu} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: 16,
    paddingRight: 10,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rank: {
    minWidth: 14,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
  },
  details: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  activeTitle: {
    color: colors.accent,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  playCount: {
    fontVariant: ['tabular-nums'],
  },
});
