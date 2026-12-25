import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isNowPlaying: boolean;
  onTogglePlayback: () => void;
  onToggleSave: () => void;
}

export function PopularTrackRow({
  track,
  isNowPlaying,
  onTogglePlayback,
  onToggleSave,
}: PopularTrackRowProps) {
  function openTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: onToggleSave,
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${track.title}, ${track.hasVideo ? 'video, ' : ''}${track.playCountDisplay} plays`}
        accessibilityHint={isNowPlaying ? 'Pauses this track' : 'Plays this track'}
        accessibilityState={{ selected: isNowPlaying }}
        onPress={onTogglePlayback}
        style={styles.playArea}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          contentFit="cover"
          accessible={false}
          style={styles.cover}
        />

        <View style={styles.details}>
          <Text
            numberOfLines={1}
            style={[styles.title, isNowPlaying && styles.nowPlayingTitle]}
          >
            {track.title}
          </Text>
          <View style={styles.playCountLine}>
            {track.hasVideo ? (
              <SymbolView
                name="play.rectangle"
                size={14}
                tintColor={colors.textSecondary}
                resizeMode="scaleAspectFit"
              />
            ) : null}
            <Text numberOfLines={1} style={styles.playCount}>
              {track.hasVideo
                ? `Video • ${track.playCountDisplay}`
                : track.playCountDisplay}
            </Text>
          </View>
        </View>
      </PressableScale>

      <IconButton
        symbolName="ellipsis"
        iconSize={20}
        tintColor={colors.textSecondary}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={openTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.sm,
  },
  playArea: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
  },
  rank: {
    minWidth: 16,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    color: colors.textPrimary,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  nowPlayingTitle: {
    color: colors.accent,
  },
  playCountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    flexShrink: 1,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
