import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import {
  triggerImpactHaptic,
  triggerSelectionHaptic,
} from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { AssetKey, PlaybackState } from '@/types/music';

export interface ArtistActionBarProps {
  artistName: string;
  monthlyListenersLabel: string;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  isFollowPending: boolean;
  playback: PlaybackState;
  isPlaybackPending: boolean;
  onPressClipPreview: () => void;
  onPressToggleFollow: () => void;
  onPressMoreMenu: () => void;
  onPressToggleShuffle: () => void;
  onPressTogglePlay: () => void;
}

export function ArtistActionBar({
  artistName,
  monthlyListenersLabel,
  clipPreviewImageKey,
  isFollowing,
  isFollowPending,
  playback,
  isPlaybackPending,
  onPressClipPreview,
  onPressToggleFollow,
  onPressMoreMenu,
  onPressToggleShuffle,
  onPressTogglePlay,
}: ArtistActionBarProps) {
  const handlePressClipPreview = () => {
    triggerSelectionHaptic();
    onPressClipPreview();
  };

  const handlePressMoreMenu = () => {
    triggerSelectionHaptic();
    onPressMoreMenu();
  };

  const handlePressToggleShuffle = () => {
    triggerSelectionHaptic();
    onPressToggleShuffle();
  };

  const handlePressTogglePlay = () => {
    triggerImpactHaptic();
    onPressTogglePlay();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.listenersText} numberOfLines={1}>
        {monthlyListenersLabel}
      </Text>

      <View style={styles.actionRow}>
        <View style={styles.leftCluster}>
          <Pressable
            testID="artist-clip-preview-button"
            accessibilityRole="button"
            accessibilityLabel={`Preview ${artistName} clip`}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            onPress={handlePressClipPreview}
            style={({ pressed }) => [
              styles.clipFrame,
              pressed && styles.pressed,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[clipPreviewImageKey]}
              style={styles.clipThumbnail}
              contentFit="cover"
              accessible={false}
            />
          </Pressable>

          <FollowPillButton
            testID="artist-follow-button"
            compact
            isFollowing={isFollowing}
            artistName={artistName}
            disabled={isFollowPending}
            onPress={onPressToggleFollow}
          />

          <Pressable
            testID="artist-header-menu-button"
            accessibilityRole="button"
            accessibilityLabel={`More options for ${artistName}`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={handlePressMoreMenu}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name="ellipsis"
              size={20}
              tintColor={colors.textSecondary}
            />
          </Pressable>
        </View>

        <View style={styles.rightCluster}>
          <Pressable
            testID="artist-shuffle-button"
            disabled={isPlaybackPending}
            accessibilityRole="button"
            accessibilityLabel="Shuffle"
            accessibilityState={{
              selected: playback.shuffleEnabled,
              disabled: isPlaybackPending,
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={handlePressToggleShuffle}
            style={({ pressed }) => [
              styles.shuffleButton,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name="shuffle"
              size={22}
              tintColor={
                playback.shuffleEnabled ? colors.accent : colors.textSecondary
              }
            />
            {playback.shuffleEnabled ? <View style={styles.shuffleDot} /> : null}
          </Pressable>

          <Pressable
            testID="artist-play-button"
            disabled={isPlaybackPending}
            accessibilityRole="button"
            accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{
              selected: playback.isPlaying,
              disabled: isPlaybackPending,
            }}
            onPress={handlePressTogglePlay}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
            ]}
          >
            <SymbolView
              name={playback.isPlaying ? 'pause.fill' : 'play.fill'}
              size={20}
              tintColor={colors.black}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  listenersText: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  clipFrame: {
    width: 32,
    height: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.borderStrong,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipThumbnail: {
    width: 24,
    height: 32,
    borderRadius: 3,
  },
  iconButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleButton: {
    width: 28,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleDot: {
    position: 'absolute',
    bottom: 0,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  playButton: {
    width: 49,
    height: 49,
    borderRadius: 24.5,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    backgroundColor: colors.accentPressed,
  },
  pressed: {
    opacity: 0.72,
  },
});
