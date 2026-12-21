import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  isPlaying: boolean;
  onPress: () => void;
  onOpenMenu: () => void;
}

export function PopularTrackRow({
  track,
  isActive,
  isPlaying,
  onPress,
  onOpenMenu,
}: PopularTrackRowProps) {
  const playState = isActive ? (isPlaying ? ', playing' : ', paused') : '';

  return (
    <View style={styles.row}>
      <HapticPressable
        testID={`track-row-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays${playState}`}
        accessibilityState={{ selected: isActive }}
        onPress={onPress}
        style={styles.main}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.artwork}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
        <View style={styles.text}>
          <Text
            testID={`track-title-${track.id}`}
            style={[styles.title, isActive && styles.activeTitle]}
            numberOfLines={1}
          >
            {track.title}
          </Text>
          <View style={styles.meta}>
            {track.hasVideo ? (
              <>
                <SymbolView name="play.rectangle" size={15} tintColor={colors.textSecondary} />
                <Text style={styles.subtitle}>Video •</Text>
              </>
            ) : null}
            <Text style={[styles.subtitle, styles.count]}>{track.playCountDisplay}</Text>
          </View>
        </View>
      </HapticPressable>
      <IconButton
        testID={`track-more-${track.id}`}
        symbol="ellipsis"
        size={20}
        tintColor={colors.textSecondary}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={onOpenMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenPadding,
    paddingRight: spacing.sm,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  rank: {
    ...typography.body,
    minWidth: 14,
    textAlign: 'center',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  artwork: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.nowPlaying,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
});
