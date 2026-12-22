import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useReducedMotion } from 'react-native-reanimated';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { OverflowMenuButton } from '@/components/ui/overflow-menu-button';
import {
  triggerMediumImpactHaptic,
  triggerSelectionHaptic,
} from '@/hooks/use-haptic-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing } from '@/theme';
import type { AssetKey, PlaybackState } from '@/types/music';

export interface ArtistActionBarProps {
  artistName: string;
  monthlyListenersLabel: string;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  playback: PlaybackState;
  isFollowPending?: boolean;
  onPressClipPreview: () => void;
  onToggleFollow: () => void;
  onPressHeaderMenu: () => void;
  onToggleShuffle: () => void;
  onTogglePlayPause: () => void;
}

export function ArtistActionBar({
  artistName,
  monthlyListenersLabel,
  clipPreviewImageKey,
  isFollowing,
  playback,
  isFollowPending = false,
  onPressClipPreview,
  onToggleFollow,
  onPressHeaderMenu,
  onToggleShuffle,
  onTogglePlayPause,
}: ArtistActionBarProps) {
  const reducedMotion = useReducedMotion();

  const handleClipPress = () => {
    triggerSelectionHaptic();
    onPressClipPreview();
  };

  const handleShufflePress = () => {
    triggerSelectionHaptic();
    onToggleShuffle();
  };

  const handlePlayPress = () => {
    triggerMediumImpactHaptic();
    onTogglePlayPause();
  };

  return (
    <View style={styles.container}>
      <Text testID="artist-monthly-listeners" style={styles.listenersLabel}>
        {monthlyListenersLabel}
      </Text>

      <View style={styles.actionRow}>
        <View style={styles.leftCluster}>
          <Pressable
            testID="artist-clip-preview-button"
            accessibilityRole="button"
            accessibilityLabel={`Preview ${artistName} clips`}
            hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
            onPress={handleClipPress}
            style={({ pressed }) => [
              styles.clipFrame,
              pressed && styles.pressed,
              pressed && !reducedMotion && styles.pressedScale,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[clipPreviewImageKey]}
              style={styles.clipImage}
              contentFit="cover"
            />
          </Pressable>

          <FollowPillButton
            testID="artist-follow-button"
            isFollowing={isFollowing}
            artistName={artistName}
            size="compact"
            disabled={isFollowPending}
            onPress={onToggleFollow}
          />

          <OverflowMenuButton
            testID="artist-header-menu-button"
            accessibilityLabel={`More options for ${artistName}`}
            onPress={onPressHeaderMenu}
          />
        </View>

        <View style={styles.rightCluster}>
          <Pressable
            testID="artist-shuffle-button"
            accessibilityRole="button"
            accessibilityLabel={
              playback.shuffleEnabled ? 'Disable shuffle' : 'Enable shuffle'
            }
            accessibilityState={{ selected: playback.shuffleEnabled }}
            onPress={handleShufflePress}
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
            accessibilityRole="button"
            accessibilityLabel={
              playback.isPlaying ? `Pause ${artistName}` : `Play ${artistName}`
            }
            accessibilityState={{ selected: playback.isPlaying }}
            onPress={handlePlayPress}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
              pressed && !reducedMotion && styles.pressedScale,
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
    paddingTop: 4,
    paddingBottom: 10,
  },
  listenersLabel: {
    fontSize: 13.5,
    fontWeight: '400',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
    marginBottom: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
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
  clipImage: {
    width: 24,
    height: 32,
    borderRadius: 3,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  shuffleButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleDot: {
    position: 'absolute',
    bottom: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  playButton: {
    width: 49,
    height: 49,
    borderRadius: 24.5,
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
  pressedScale: {
    transform: [{ scale: 0.94 }],
  },
});
