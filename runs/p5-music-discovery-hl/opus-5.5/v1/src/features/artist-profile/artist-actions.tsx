import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { FollowButton } from '@/components/music/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistActionsProps {
  artist: ArtistProfileResponse;
  onPressClip: () => void;
  onToggleFollow: () => void;
  onOpenMenu: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

const PLAY_BUTTON_SIZE = 48;

/**
 * Monthly listeners line plus the clip, Follow, overflow, shuffle and play controls.
 */
export function ArtistActions({
  artist,
  onPressClip,
  onToggleFollow,
  onOpenMenu,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionsProps) {
  const { isPlaying, shuffleEnabled } = artist.playback;

  return (
    <View style={styles.container}>
      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
      <View style={styles.row}>
        <HapticPressable
          testID="artist-clip-preview"
          accessibilityRole="button"
          accessibilityLabel="Preview clip"
          hitSlop={{ top: 2, bottom: 2, left: 6, right: 6 }}
          onPress={onPressClip}
          style={styles.clip}
        >
          <Image
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            style={styles.clipImage}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />
        </HapticPressable>
        <FollowButton
          testID="artist-follow"
          artistName={artist.name}
          isFollowing={artist.isFollowing}
          onPress={onToggleFollow}
        />
        <IconButton
          testID="artist-more"
          symbol="ellipsis"
          size={22}
          tintColor={colors.textSecondary}
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={onOpenMenu}
        />
        <View style={styles.spacer} />
        <IconButton
          testID="artist-shuffle"
          symbol="shuffle"
          size={24}
          tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
          accessibilityLabel="Shuffle"
          accessibilityRole="togglebutton"
          accessibilityState={{ checked: shuffleEnabled }}
          onPress={onToggleShuffle}
        />
        <HapticPressable
          testID="artist-play"
          haptic="impact"
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          accessibilityState={{ selected: isPlaying }}
          onPress={onTogglePlay}
          pressedOpacity={0.8}
          style={styles.play}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={22}
            tintColor={colors.textOnAccent}
          />
        </HapticPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm + 1,
    gap: spacing.sm,
  },
  listeners: {
    ...typography.body,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  clip: {
    width: 32,
    height: 40,
    minHeight: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: '#9B9B9B',
    overflow: 'hidden',
    marginRight: spacing.sm,
  },
  clipImage: {
    width: '100%',
    height: '100%',
  },
  spacer: {
    flex: 1,
  },
  play: {
    width: PLAY_BUTTON_SIZE,
    height: PLAY_BUTTON_SIZE,
    borderRadius: PLAY_BUTTON_SIZE / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.xs,
  },
});
