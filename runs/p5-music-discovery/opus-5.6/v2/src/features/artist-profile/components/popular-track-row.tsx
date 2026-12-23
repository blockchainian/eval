import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { useToggleSavedItem } from '@/hooks/use-toggle-saved-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isPlaying: boolean;
  onToggleTrack: (trackId: string) => void;
}

export function PopularTrackRow({
  track,
  isPlaying,
  onToggleTrack,
}: PopularTrackRowProps) {
  const toggleSavedItem = useToggleSavedItem();
  const spokenDetails = `${track.rank}. ${track.title}, ${track.playCountDisplay} plays`;

  function showTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          toggleSavedItem({ itemId: track.id, isSaved: track.isSaved }),
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          track.hasVideo ? `${spokenDetails}, video` : spokenDetails
        }
        accessibilityState={{ selected: isPlaying }}
        onPress={() => onToggleTrack(track.id)}
        style={({ pressed }) => [styles.track, pressed && styles.pressed]}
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
            style={[styles.title, isPlaying && styles.playingTitle]}
          >
            {track.title}
          </Text>
          <View style={styles.playCountRow}>
            {track.hasVideo && (
              <>
                <SymbolView
                  name="play.rectangle"
                  size={15}
                  tintColor={colors.textSecondary}
                />
                <Text style={styles.playCount}>Video •</Text>
              </>
            )}
            <Text numberOfLines={1} style={styles.playCount}>
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </Pressable>

      <IconButton
        symbolName="ellipsis"
        size={20}
        tintColor={colors.textSecondary}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={showTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  rank: {
    minWidth: 20,
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    color: colors.textPrimary,
  },
  cover: {
    width: 48,
    height: 48,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  playingTitle: {
    color: colors.accent,
  },
  playCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
