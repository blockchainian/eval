import { StyleSheet, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { useUpdatePlayback } from '@/hooks/use-catalog-mutations';
import { colors, radius } from '@/theme';
import type { PlaybackState } from '@/types/music';

export interface PlaybackControlsProps {
  artistName: string;
  playback: PlaybackState;
  firstTrackId: string | null;
}

export function PlaybackControls({ artistName, playback, firstTrackId }: PlaybackControlsProps) {
  const updatePlayback = useUpdatePlayback();
  const { activeTrackId, isPlaying, shuffleEnabled } = playback;

  function togglePlaying() {
    if (isPlaying) {
      updatePlayback.mutate({ isPlaying: false });
    } else {
      updatePlayback.mutate({ trackId: activeTrackId ?? firstTrackId, isPlaying: true });
    }
  }

  return (
    <View style={styles.controls}>
      <HapticPressable
        testID="shuffle"
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: shuffleEnabled }}
        onPress={() => updatePlayback.mutate({ shuffleEnabled: !shuffleEnabled })}
        style={styles.shuffleButton}
      >
        <Icon
          name="shuffle"
          size={24}
          color={shuffleEnabled ? colors.accent : colors.textSecondary}
        />
      </HapticPressable>

      <HapticPressable
        testID="play"
        accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${artistName}`}
        onPress={togglePlaying}
        style={styles.playButton}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} size={18} color="black" />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shuffleButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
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
