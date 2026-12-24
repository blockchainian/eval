import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { OverflowButton } from '@/components/catalog/overflow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { TrackPlayCount } from '@/features/artist-profile/track-play-count';
import { useSaveItem, useUpdatePlayback } from '@/hooks/use-catalog-mutations';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack, PlaybackState } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  playback: PlaybackState;
}

export function PopularTrackRow({ track, playback }: PopularTrackRowProps) {
  const updatePlayback = useUpdatePlayback();
  const saveItem = useSaveItem();
  const isActive = playback.activeTrackId === track.id;

  function playOrPauseTrack() {
    if (isActive) {
      updatePlayback.mutate({ isPlaying: !playback.isPlaying });
    } else {
      updatePlayback.mutate({ trackId: track.id, isPlaying: true });
    }
  }

  function openTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => saveItem.mutate({ itemId: track.id, isSaved: !track.isSaved }),
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <HapticPressable
        testID={`track-${track.id}`}
        accessibilityLabel={`${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActive }}
        onPress={playOrPauseTrack}
        style={styles.track}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} contentFit="cover" />

        <View style={styles.details}>
          <Text numberOfLines={1} style={[styles.title, isActive && styles.activeTitle]}>
            {track.title}
          </Text>
          <TrackPlayCount
            playCountDisplay={track.playCountDisplay}
            hasVideo={track.hasVideo}
          />
        </View>
      </HapticPressable>

      <OverflowButton
        testID={`track-overflow-${track.id}`}
        subject={track.title}
        onPress={openTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingLeft: spacing.xs,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  track: {
    flex: 1,
    minHeight: 64,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rank: {
    ...typography.body,
    minWidth: 38,
    textAlign: 'center',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    marginLeft: spacing.md,
    gap: spacing.xs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.accent,
  },
});
