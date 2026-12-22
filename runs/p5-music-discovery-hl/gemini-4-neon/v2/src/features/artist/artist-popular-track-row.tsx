import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { presentNativeActionMenu } from '@/lib/feedback/native-menu';
import { colors, layout, radius, spacing } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface ArtistPopularTrackRowProps {
  track: ArtistPopularTrack;
  isActiveTrack: boolean;
  isPlaying: boolean;
  onSelectTrack: (trackId: string) => void;
  onToggleSaveTrack: (trackId: string) => void;
}

export function ArtistPopularTrackRow({
  track,
  isActiveTrack,
  isPlaying,
  onSelectTrack,
  onToggleSaveTrack,
}: ArtistPopularTrackRowProps) {
  const playbackDescriptor = isActiveTrack
    ? isPlaying
      ? 'playing'
      : 'paused'
    : 'not playing';

  function openTrackMenu() {
    triggerSelectionHaptic();
    presentNativeActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => {
          onToggleSaveTrack(track.id);
        },
      },
    ]);
  }

  return (
    <View style={styles.row} testID={`popular-track-row-${track.id}`}>
      <PressableScale
        testID={`popular-track-pressable-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays, ${playbackDescriptor}`}
        accessibilityState={{ selected: isActiveTrack }}
        onPress={() => {
          triggerSelectionHaptic();
          onSelectTrack(track.id);
        }}
        style={styles.trackButton}
        activeScale={0.98}
      >
        <Text style={styles.rankText}>{track.rank}</Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
          accessible={false}
        />

        <View style={styles.textColumn}>
          <Text
            testID={`popular-track-title-${track.id}`}
            style={[styles.title, isActiveTrack && styles.activeTitle]}
            numberOfLines={1}
          >
            {track.title}
          </Text>

          <View style={styles.metaRow}>
            {track.hasVideo ? (
              <>
                <SymbolView
                  name="play.rectangle"
                  tintColor={colors.textSecondary}
                  size={13}
                  accessible={false}
                />
                <Text style={styles.metaText}>Video •</Text>
              </>
            ) : null}
            <Text style={styles.metaText} numberOfLines={1}>
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </PressableScale>

      <PressableScale
        testID={`popular-track-overflow-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
        onPress={openTrackMenu}
        style={styles.overflowButton}
        activeScale={0.9}
      >
        <SymbolView
          name="ellipsis"
          tintColor={colors.textSecondary}
          size={18}
        />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenHorizontalPadding,
    paddingRight: spacing.xs,
    paddingVertical: 7,
  },
  trackButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  rankText: {
    width: 18,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
  textColumn: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.activeTrack,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  overflowButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
