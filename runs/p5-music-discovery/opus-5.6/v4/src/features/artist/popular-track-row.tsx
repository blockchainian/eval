import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { MoreIcon, VideoIcon } from '@/components/ui/icons';
import { usePlaybackMutation, useSaveMutation } from '@/hooks/use-catalog-mutations';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack, PlaybackState } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  playback: PlaybackState;
}

export function PopularTrackRow({ track, playback }: PopularTrackRowProps) {
  const { mutate: updatePlayback } = usePlaybackMutation();
  const isActive = playback.activeTrackId === track.id;
  const isPlaying = isActive && playback.isPlaying;

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        accessibilityState={{ selected: isPlaying }}
        accessibilityValue={{ text: `${track.playCountDisplay} plays` }}
        onPress={() => updatePlayback({ trackId: track.id, isPlaying: !isPlaying })}
        style={styles.playArea}
      >
        <Text style={styles.rank}>{track.rank}</Text>

        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} contentFit="cover" />

        <View style={styles.details}>
          <Text numberOfLines={1} style={[styles.title, isActive && styles.activeTitle]}>
            {track.title}
          </Text>
          <TrackPlayCount track={track} />
        </View>
      </HapticPressable>

      <TrackMenuButton track={track} />
    </View>
  );
}

function TrackPlayCount({ track }: { track: ArtistPopularTrack }) {
  return (
    <View style={styles.playCountRow}>
      {track.hasVideo ? <VideoIcon size={13} /> : null}

      <Text numberOfLines={1} style={styles.playCount}>
        {track.hasVideo ? `Video • ${track.playCountDisplay}` : track.playCountDisplay}
      </Text>
    </View>
  );
}

function TrackMenuButton({ track }: { track: ArtistPopularTrack }) {
  const { mutate: updateSaved } = useSaveMutation();
  const { id, title, isSaved } = track;

  const openTrackMenu = () => {
    showActionMenu(title, [
      {
        label: isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => updateSaved({ itemId: id, isSaved: !isSaved }),
      },
    ]);
  };

  return (
    <HapticPressable
      accessibilityLabel={`More options for ${title}`}
      onPress={openTrackMenu}
      style={styles.menuButton}
    >
      <MoreIcon size={23} color={colors.iconMuted} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
  },
  playArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: spacing.lg,
    paddingVertical: spacing.sm,
  },
  rank: {
    minWidth: 12,
    marginRight: 14,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    color: colors.textPrimary,
  },
  cover: {
    width: 48,
    height: 48,
    marginRight: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: 6,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.accent,
  },
  playCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    ...typography.caption,
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
