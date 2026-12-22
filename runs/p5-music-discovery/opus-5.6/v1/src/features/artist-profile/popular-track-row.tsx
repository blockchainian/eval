import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/show-action-menu';
import { colors, layout, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onToggleSaved: () => void;
}

export function PopularTrackRow({
  track,
  isPlaying,
  onTogglePlay,
  onToggleSaved,
}: PopularTrackRowProps) {
  const playCountLabel = track.hasVideo
    ? `Video • ${track.playCountDisplay}`
    : track.playCountDisplay;

  function showTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: onToggleSaved,
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <FeedbackPressable
        accessibilityLabel={`${track.rank}, ${track.title}, ${playCountLabel} plays`}
        accessibilityHint={isPlaying ? 'Pauses this track' : 'Plays this track'}
        accessibilityState={{ selected: isPlaying }}
        hapticFeedback="impact"
        onPress={onTogglePlay}
        style={styles.trackLink}
        testID={`popular-track-${track.id}`}
      >
        <Text maxFontSizeMultiplier={1.4} style={styles.rank}>
          {track.rank}
        </Text>
        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
        />

        <View style={styles.labels}>
          <Text
            numberOfLines={1}
            style={[styles.title, isPlaying && styles.playingTitle]}
          >
            {track.title}
          </Text>
          <View style={styles.playCountLine}>
            {track.hasVideo ? (
              <SymbolView
                name="play.rectangle"
                size={14}
                tintColor={colors.textSecondary}
              />
            ) : null}
            <Text numberOfLines={1} style={styles.playCount}>
              {playCountLabel}
            </Text>
          </View>
        </View>
      </FeedbackPressable>

      <IconButton
        accessibilityLabel={`More options for ${track.title}`}
        hapticFeedback="selection"
        onPress={showTrackMenu}
        symbolName="ellipsis"
        symbolSize={20}
        tintColor={colors.textSecondary}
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
  trackLink: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: layout.screenGutter,
    paddingVertical: spacing.sm,
  },
  rank: {
    minWidth: 20,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  labels: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  playingTitle: {
    color: colors.accent,
  },
  playCountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    ...typography.caption,
    flexShrink: 1,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
