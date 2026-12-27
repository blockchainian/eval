import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { useSavedItem } from '@/hooks/use-saved-item';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface ArtistTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  onPress: () => void;
}

export function ArtistTrackRow({
  track,
  isActive,
  onPress,
}: ArtistTrackRowProps) {
  const { setItemSaved } = useSavedItem(track.id);

  const showTrackMenu = () => {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        isDestructive: track.isSaved,
        onSelect: () => setItemSaved(!track.isSaved),
      },
    ]);
  };

  return (
    <View style={styles.row}>
      <HapticPressable
        testID={`track-row-${track.id}`}
        accessibilityLabel={`${track.rank}, ${track.title}, ${track.hasVideo ? 'video, ' : ''}${track.playCountDisplay} plays`}
        accessibilityHint="Plays or pauses this track"
        accessibilityState={{ selected: isActive }}
        onPress={onPress}
        style={styles.track}
      >
        <Text style={styles.rank}>{track.rank}</Text>

        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />

        <View style={styles.texts}>
          <Text
            numberOfLines={1}
            style={[styles.title, isActive && styles.activeTitle]}
          >
            {track.title}
          </Text>

          <View style={styles.playCountLine}>
            {track.hasVideo ? (
              <SymbolView
                name="play.rectangle"
                size={14}
                tintColor={colors.textSecondary}
              />
            ) : null}
            <Text numberOfLines={1} style={styles.playCount}>
              {track.hasVideo ? 'Video • ' : ''}
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </HapticPressable>

      <IconButton
        symbolName="ellipsis"
        symbolSize={21}
        color="#878787"
        accessibilityLabel={`More options for ${track.title}`}
        onPress={showTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 10,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  rank: {
    ...typography.caption,
    minWidth: 14,
    color: colors.textPrimary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  texts: {
    flex: 1,
    gap: 5,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.activeTrack,
  },
  playCountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    ...typography.caption,
    color: colors.textSecondary,
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
});
