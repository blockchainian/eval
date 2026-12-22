import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerImpactHaptic, triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { AssetKey, PlaybackState } from '@/types/music';

export interface ArtistActionBarProps {
  artistName: string;
  monthlyListenersLabel: string;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  playback: PlaybackState;
  isFollowPending?: boolean;
  isPlaybackPending?: boolean;
  onPressClipPreview: () => void;
  onToggleFollow: () => void;
  onPressOverflow: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActionBar({
  artistName,
  monthlyListenersLabel,
  clipPreviewImageKey,
  isFollowing,
  playback,
  isFollowPending = false,
  isPlaybackPending = false,
  onPressClipPreview,
  onToggleFollow,
  onPressOverflow,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionBarProps) {
  return (
    <View style={styles.container}>
      <Text testID="artist-monthly-listeners" style={styles.listeners}>
        {monthlyListenersLabel}
      </Text>

      <View style={styles.actionRow}>
        <View style={styles.leftCluster}>
          <Pressable
            testID="artist-clip-preview-button"
            accessibilityRole="button"
            accessibilityLabel={`Preview ${artistName} clip`}
            hitSlop={6}
            onPress={() => {
              triggerSelectionHaptic();
              onPressClipPreview();
            }}
            style={({ pressed }) => [
              styles.clipFrame,
              pressed && styles.pressed,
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

          <Pressable
            testID="artist-overflow-button"
            accessibilityRole="button"
            accessibilityLabel={`More options for ${artistName}`}
            hitSlop={10}
            onPress={() => {
              triggerSelectionHaptic();
              onPressOverflow();
            }}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={20}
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
            hitSlop={10}
            onPress={() => {
              triggerImpactHaptic();
              onToggleShuffle();
            }}
            style={({ pressed }) => [
              styles.shuffleButton,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name="shuffle"
              tintColor={
                playback.shuffleEnabled ? colors.accent : colors.textSecondary
              }
              size={22}
            />
            {playback.shuffleEnabled ? (
              <View style={styles.shuffleDot} testID="shuffle-active-dot" />
            ) : null}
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
            onPress={() => {
              triggerImpactHaptic();
              onTogglePlay();
            }}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.playButtonPressed,
            ]}
          >
            <SymbolView
              name={playback.isPlaying ? 'pause.fill' : 'play.fill'}
              tintColor={colors.black}
              size={21}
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
    paddingBottom: 14,
    gap: 12,
  },
  listeners: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '500',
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
    gap: 16,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  clipFrame: {
    width: 32,
    height: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.clipBorder,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipImage: {
    width: 24,
    height: 32,
    borderRadius: 3,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  iconButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleButton: {
    width: 32,
    height: 32,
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
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    backgroundColor: colors.accentPressed,
    transform: [{ scale: 0.96 }],
  },
  pressed: {
    opacity: 0.72,
  },
});
