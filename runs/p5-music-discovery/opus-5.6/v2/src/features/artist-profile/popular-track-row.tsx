import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import {
  usePlaybackMutation,
  useSavedItemMutation,
} from '@/hooks/use-music-mutations';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack, PlaybackState } from '@/types/music';

export interface PopularTrackRowProps {
  artistSlug: string;
  track: ArtistPopularTrack;
  playback: PlaybackState;
}

export function PopularTrackRow({
  artistSlug,
  track,
  playback,
}: PopularTrackRowProps) {
  const playbackMutation = usePlaybackMutation(artistSlug);
  const savedItemMutation = useSavedItemMutation();
  const isActive = playback.activeTrackId === track.id;
  const isPlaying = isActive && playback.isPlaying;

  const showTrackMenu = () => {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          savedItemMutation.mutate({
            itemId: track.id,
            isSaved: !track.isSaved,
          }),
      },
    ]);
  };

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${track.title}`}
        accessibilityState={{ selected: isActive }}
        accessibilityValue={{ text: `${track.playCountDisplay} plays` }}
        onPress={() =>
          playbackMutation.mutate({ trackId: track.id, isPlaying: !isPlaying })
        }
        style={styles.playTarget}
      >
        <Text maxFontSizeMultiplier={1.5} style={styles.rank}>
          {track.rank}
        </Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          contentFit="cover"
          style={styles.cover}
        />

        <View style={styles.titles}>
          <Text
            numberOfLines={1}
            style={[styles.title, isActive && styles.activeTitle]}
          >
            {track.title}
          </Text>

          <View style={styles.playCountLine}>
            {track.hasVideo && (
              <>
                <SymbolView
                  name="play.rectangle"
                  size={13}
                  tintColor={colors.textSecondary}
                />
                <Text style={styles.playCount}>Video •</Text>
              </>
            )}
            <Text style={styles.playCount}>{track.playCountDisplay}</Text>
          </View>
        </View>
      </HapticPressable>

      <IconButton
        accessibilityLabel={`More options for ${track.title}`}
        symbolName="ellipsis"
        size={20}
        color={colors.overflowMuted}
        onPress={showTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingRight: 6,
  },
  playTarget: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rank: {
    ...typography.caption,
    minWidth: 14,
    color: colors.textPrimary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.accent,
  },
  playCountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
