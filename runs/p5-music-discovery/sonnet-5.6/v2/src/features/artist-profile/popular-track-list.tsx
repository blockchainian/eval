import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { usePlaybackUpdate } from '@/features/artist-profile/use-playback-update';
import { useSavedItem } from '@/hooks/use-saved-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/show-action-menu';
import { colors, spacing } from '@/theme';
import type { ArtistPopularTrack, PlaybackState } from '@/types/music';

export interface PopularTrackListProps {
  tracks: ArtistPopularTrack[];
  playback: PlaybackState;
}

export function PopularTrackList({ tracks, playback }: PopularTrackListProps) {
  const playbackUpdate = usePlaybackUpdate();
  const savedItem = useSavedItem();

  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>
        Popular
      </Text>

      {tracks.map((track) => {
        const isActive = track.id === playback.activeTrackId;
        const saveActionLabel = track.isSaved
          ? 'Remove from Library'
          : 'Save to Library';

        return (
          <View key={track.id} style={styles.row}>
            <PressableFeedback
              testID={`track-${track.id}`}
              accessibilityLabel={`${track.title}, ${track.playCountDisplay} plays`}
              accessibilityState={{ selected: isActive }}
              disabled={playbackUpdate.isPending}
              onPress={() => {
                playbackUpdate.mutate(
                  isActive
                    ? { isPlaying: !playback.isPlaying }
                    : { trackId: track.id, isPlaying: true },
                );
              }}
              style={styles.track}
            >
              <Text style={styles.rank}>{track.rank}</Text>
              <Image
                source={IMAGE_ASSETS[track.imageKey]}
                style={styles.artwork}
                contentFit="cover"
              />
              <View style={styles.trackText}>
                <Text
                  numberOfLines={1}
                  style={[styles.title, isActive && styles.activeTitle]}
                >
                  {track.title}
                </Text>
                <View style={styles.details}>
                  {track.hasVideo ? (
                    <>
                      <SymbolView
                        name="play.square"
                        tintColor={colors.textSecondary}
                        size={13}
                      />
                      <Text style={styles.detailText}>Video •</Text>
                    </>
                  ) : null}
                  <Text style={styles.detailText}>{track.playCountDisplay}</Text>
                </View>
              </View>
            </PressableFeedback>

            <PressableFeedback
              accessibilityLabel={`More options for ${track.title}`}
              accessibilityValue={{
                text: track.isSaved ? 'Saved to Library' : undefined,
              }}
              onPress={() => {
                showActionMenu(track.title, [
                  {
                    label: saveActionLabel,
                    onSelect: () => {
                      savedItem.mutate({
                        itemId: track.id,
                        isSaved: !track.isSaved,
                      });
                    },
                  },
                ]);
              }}
              style={styles.menuButton}
            >
              <SymbolView name="ellipsis" tintColor={colors.textMuted} size={20} />
            </PressableFeedback>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    marginTop: 15,
    marginBottom: 9,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingRight: spacing.sm,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: spacing.lg,
  },
  rank: {
    width: 26,
    color: colors.textPrimary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: 4,
  },
  trackText: {
    flex: 1,
    marginLeft: spacing.md,
    gap: 3,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  activeTitle: {
    color: colors.playingText,
  },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
