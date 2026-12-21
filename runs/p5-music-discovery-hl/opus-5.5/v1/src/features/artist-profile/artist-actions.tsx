import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { IconButton } from '@/components/ui/icon-button';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, sizes, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistActionsProps {
  artist: ArtistProfileResponse;
  onOpenClipPreview: () => void;
  onToggleFollow: () => void;
  onOpenMenu: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActions({
  artist,
  onOpenClipPreview,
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
        <Tappable
          testID="clip-preview"
          accessibilityRole="button"
          accessibilityLabel={`Play ${artist.name} clip preview`}
          onPress={onOpenClipPreview}
          style={styles.clipTarget}
        >
          <Image
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            style={styles.clip}
            contentFit="cover"
            accessible={false}
          />
        </Tappable>
        <FollowButton
          testID="follow-button"
          artistName={artist.name}
          isFollowing={artist.isFollowing}
          onPress={onToggleFollow}
        />
        <IconButton
          testID="artist-menu"
          symbol="ellipsis"
          size={22}
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={onOpenMenu}
        />
        <View style={styles.spacer} />
        <IconButton
          testID="shuffle-button"
          symbol="shuffle"
          size={26}
          color={shuffleEnabled ? colors.accent : colors.textSecondary}
          accessibilityLabel="Shuffle"
          selected={shuffleEnabled}
          onPress={onToggleShuffle}
          style={styles.shuffle}
        />
        <Tappable
          testID="play-button"
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? `Pause ${artist.name}` : `Play ${artist.name}`}
          accessibilityState={{ selected: isPlaying }}
          pressedOpacity={0.8}
          onPress={onTogglePlay}
          style={styles.play}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            tintColor={colors.textOnAccent}
            size={22}
          />
        </Tappable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
  listeners: {
    ...typography.bodyRegular,
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  clipTarget: {
    minHeight: sizes.touchTarget,
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  shuffle: {
    marginRight: -spacing.sm,
  },
  clip: {
    width: 32,
    height: 40,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.outline,
  },
  spacer: {
    flex: 1,
  },
  play: {
    width: sizes.playButton,
    height: sizes.playButton,
    borderRadius: sizes.playButton / 2,
    backgroundColor: colors.accentActive,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
});
