import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { getHitSlop } from '@/lib/hit-slop';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

const PLAY_BUTTON_SIZE = 49;
const CLIP_FRAME = { width: 32, height: 40 };

export interface ArtistActionRowProps {
  artist: ArtistProfileResponse;
  onOpenClipPreview: () => void;
  onToggleFollow: () => void;
  onOpenMenu: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActionRow({
  artist,
  onOpenClipPreview,
  onToggleFollow,
  onOpenMenu,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionRowProps) {
  const { isPlaying, shuffleEnabled } = artist.playback;

  return (
    <View style={styles.container}>
      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
      <View style={styles.row}>
        <View style={styles.cluster}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Preview clip from ${artist.name}`}
            hitSlop={getHitSlop(CLIP_FRAME.width, CLIP_FRAME.height)}
            onPress={onOpenClipPreview}
            style={({ pressed }) => [styles.clipFrame, pressed && styles.pressed]}
          >
            <Image
              source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
              contentFit="cover"
              accessible={false}
              style={styles.clipImage}
            />
          </Pressable>
          <FollowButton
            size="compact"
            isFollowing={artist.isFollowing}
            artistName={artist.name}
            onPress={onToggleFollow}
          />
          <IconButton
            symbol="ellipsis"
            size={22}
            color={colors.textSecondary}
            accessibilityLabel={`More options for ${artist.name}`}
            onPress={onOpenMenu}
          />
        </View>
        <View style={styles.cluster}>
          <View style={styles.shuffle}>
            <IconButton
              symbol="shuffle"
              size={26}
              color={shuffleEnabled ? colors.accent : colors.textSecondary}
              accessibilityLabel="Shuffle"
              accessibilityState={{ selected: shuffleEnabled }}
              onPress={onToggleShuffle}
            />
            {shuffleEnabled ? <View style={styles.shuffleDot} /> : null}
          </View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{ selected: isPlaying }}
            onPress={onTogglePlay}
            style={styles.playButton}
          >
            <SymbolView
              name={isPlaying ? 'pause.fill' : 'play.fill'}
              tintColor={colors.textInverse}
              size={22}
            />
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  listeners: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  clipFrame: {
    width: CLIP_FRAME.width,
    height: CLIP_FRAME.height,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    borderRadius: 4,
    borderCurve: 'continuous',
    padding: 2,
  },
  clipImage: {
    width: 24,
    height: 32,
    borderRadius: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  shuffle: {
    alignItems: 'center',
  },
  shuffleDot: {
    position: 'absolute',
    bottom: -8,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  playButton: {
    width: PLAY_BUTTON_SIZE,
    height: PLAY_BUTTON_SIZE,
    borderRadius: PLAY_BUTTON_SIZE / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
