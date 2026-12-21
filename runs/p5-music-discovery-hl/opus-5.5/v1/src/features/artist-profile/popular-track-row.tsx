import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IconButton } from '@/components/ui/icon-button';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, sizes, spacing, typography } from '@/theme';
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
  const playCountLabel = track.hasVideo
    ? `Video • ${track.playCountDisplay}`
    : track.playCountDisplay;

  return (
    <View style={styles.row}>
      <Tappable
        testID={`track-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${playCountLabel} plays`}
        accessibilityHint={isActive && isPlaying ? 'Pauses this track' : 'Plays this track'}
        accessibilityState={{ selected: isActive }}
        hitSlop={0}
        onPress={onPress}
        style={styles.main}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
          accessible={false}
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
              <SymbolView
                name="play.rectangle"
                tintColor={colors.textSecondary}
                size={16}
              />
            ) : null}
            <Text style={styles.count} numberOfLines={1}>
              {playCountLabel}
            </Text>
          </View>
        </View>
      </Tappable>
      <IconButton
        testID={`track-menu-${track.id}`}
        symbol="ellipsis"
        size={20}
        color={colors.textSecondary}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={onOpenMenu}
        style={styles.menu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rank: {
    ...typography.rowTitle,
    color: colors.textPrimary,
    minWidth: 18,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    marginRight: -spacing.xs,
  },
  cover: {
    width: sizes.artwork,
    height: sizes.artwork,
    borderRadius: 2,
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
    color: colors.accentActive,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  count: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  menu: {
    marginRight: -spacing.sm,
  },
});
