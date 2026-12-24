import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { AssetKey } from '@/types/music';

interface ArtistActionRowProps {
  artistName: string;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  isPlaying: boolean;
  isShuffleEnabled: boolean;
  onOpenClipPreview: () => void;
  onToggleFollow: () => void;
  onOpenArtistMenu: () => void;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActionRow({
  artistName,
  clipPreviewImageKey,
  isFollowing,
  isPlaying,
  isShuffleEnabled,
  onOpenClipPreview,
  onToggleFollow,
  onOpenArtistMenu,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionRowProps) {
  return (
    <View style={styles.row}>
      {/* Artist actions */}
      <View style={styles.cluster}>
        <HapticPressable
          accessibilityLabel={`Preview ${artistName} clip`}
          hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
          onPress={onOpenClipPreview}
          style={styles.clipFrame}
        >
          <Image
            source={IMAGE_ASSETS[clipPreviewImageKey]}
            contentFit="cover"
            style={styles.clipImage}
          />
        </HapticPressable>

        <FollowButton
          artistName={artistName}
          isFollowing={isFollowing}
          width={72}
          height={32}
          onPress={onToggleFollow}
        />

        <HapticPressable
          accessibilityLabel={`More options for ${artistName}`}
          onPress={onOpenArtistMenu}
          style={styles.iconButton}
        >
          <SymbolView name="ellipsis" tintColor={colors.textSecondary} size={22} />
        </HapticPressable>
      </View>

      {/* Playback controls */}
      <View style={styles.cluster}>
        <HapticPressable
          haptic
          accessibilityRole="switch"
          accessibilityLabel="Shuffle"
          accessibilityState={{ checked: isShuffleEnabled }}
          onPress={onToggleShuffle}
          style={styles.iconButton}
        >
          <SymbolView
            name="shuffle"
            tintColor={isShuffleEnabled ? colors.accent : colors.textSecondary}
            size={26}
          />
        </HapticPressable>

        <HapticPressable
          haptic
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={onTogglePlay}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            tintColor={colors.onLight}
            size={20}
          />
        </HapticPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  cluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clipFrame: {
    width: 32,
    height: 40,
    padding: 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  clipImage: {
    flex: 1,
    borderRadius: 2,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24.5,
    backgroundColor: colors.accent,
  },
});
