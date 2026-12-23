import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
} from '@/lib/feedback/haptics';
import { colors, layout, radius, spacing } from '@/theme';
import type { AssetKey, PlaybackState } from '@/types/music';

export interface ArtistActionBarProps {
  artistName: string;
  monthlyListenersLabel: string;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  playback: PlaybackState;
  isFollowPending: boolean;
  isPlaybackPending: boolean;
  onOpenClipPreview: () => void;
  onToggleFollow: () => void;
  onOpenArtistMenu: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActionBar({
  artistName,
  monthlyListenersLabel,
  clipPreviewImageKey,
  isFollowing,
  playback,
  isFollowPending,
  isPlaybackPending,
  onOpenClipPreview,
  onToggleFollow,
  onOpenArtistMenu,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionBarProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.listenersText}>{monthlyListenersLabel}</Text>

      <View style={styles.controlsRow}>
        <View style={styles.leftControls}>
          <PressableScale
            testID="artist-clip-preview-button"
            accessibilityRole="button"
            accessibilityLabel={`Preview ${artistName} video clip`}
            hitSlop={6}
            onPress={() => {
              triggerSelectionHaptic();
              onOpenClipPreview();
            }}
            style={styles.clipFrame}
          >
            <Image
              source={IMAGE_ASSETS[clipPreviewImageKey]}
              style={styles.clipImage}
              contentFit="cover"
              accessible={false}
            />
          </PressableScale>

          <FollowPillButton
            testID="artist-follow-button"
            artistName={artistName}
            isFollowing={isFollowing}
            disabled={isFollowPending}
            onToggleFollow={onToggleFollow}
          />

          <PressableScale
            testID="artist-header-overflow-button"
            accessibilityRole="button"
            accessibilityLabel={`More options for ${artistName}`}
            onPress={() => {
              triggerSelectionHaptic();
              onOpenArtistMenu();
            }}
            style={styles.iconButton}
            activeScale={0.9}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={20}
            />
          </PressableScale>
        </View>

        <View style={styles.rightControls}>
          <PressableScale
            testID="artist-shuffle-button"
            disabled={isPlaybackPending}
            accessibilityRole="button"
            accessibilityLabel={
              playback.shuffleEnabled ? 'Disable shuffle' : 'Enable shuffle'
            }
            accessibilityState={{
              selected: playback.shuffleEnabled,
              disabled: isPlaybackPending,
            }}
            onPress={() => {
              triggerSelectionHaptic();
              onToggleShuffle();
            }}
            style={styles.shuffleButton}
            activeScale={0.9}
          >
            <SymbolView
              name="shuffle"
              tintColor={
                playback.shuffleEnabled ? colors.accent : colors.textSecondary
              }
              size={22}
            />
            {playback.shuffleEnabled ? (
              <View style={styles.shuffleActiveDot} />
            ) : null}
          </PressableScale>

          <PressableScale
            testID="artist-play-button"
            disabled={isPlaybackPending}
            accessibilityRole="button"
            accessibilityLabel={
              playback.isPlaying ? `Pause ${artistName}` : `Play ${artistName}`
            }
            accessibilityState={{
              selected: playback.isPlaying,
              disabled: isPlaybackPending,
            }}
            onPress={() => {
              triggerImpactHaptic();
              onTogglePlay();
            }}
            style={styles.playButton}
            activeScale={0.94}
          >
            <SymbolView
              name={playback.isPlaying ? 'pause.fill' : 'play.fill'}
              tintColor={colors.artistBackground}
              size={20}
            />
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: layout.screenHorizontalPadding,
    paddingTop: 6,
    gap: 10,
  },
  listenersText: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  clipFrame: {
    width: 30,
    height: 38,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    padding: 1.5,
    overflow: 'hidden',
  },
  clipImage: {
    width: '100%',
    height: '100%',
    borderRadius: 4,
  },
  iconButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shuffleButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleActiveDot: {
    position: 'absolute',
    bottom: 6,
    width: 4,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
