import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IconButton } from '@/components/ui/icon-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  isPlaying: boolean;
  onPress: (track: ArtistPopularTrack) => void;
  onOpenMenu: (track: ArtistPopularTrack) => void;
}

function describeTrack(track: ArtistPopularTrack, isActive: boolean, isPlaying: boolean): string {
  const parts = [`${track.rank}. ${track.title}`];
  if (track.hasVideo) {
    parts.push('Video');
  }

  parts.push(`${track.playCountDisplay} plays`);
  if (isActive) {
    parts.push(isPlaying ? 'Now playing' : 'Paused');
  }

  return parts.join(', ');
}

export function PopularTrackRow({
  track,
  isActive,
  isPlaying,
  onPress,
  onOpenMenu,
}: PopularTrackRowProps) {
  return (
    <View style={styles.row} testID={`track-row-${track.id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={describeTrack(track, isActive, isPlaying)}
        accessibilityState={{ selected: isActive }}
        onPress={() => onPress(track)}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          contentFit="cover"
          accessible={false}
          style={styles.cover}
        />
        <View style={styles.text}>
          <Text
            style={[styles.title, isActive && styles.activeTitle]}
            numberOfLines={1}
          >
            {track.title}
          </Text>
          <View style={styles.meta}>
            {track.hasVideo ? (
              <>
                <SymbolView
                  name="play.rectangle.fill"
                  tintColor={colors.textSecondary}
                  size={13}
                />
                <Text style={styles.plays}>Video •</Text>
              </>
            ) : null}
            <Text style={styles.plays} numberOfLines={1}>
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </Pressable>
      <IconButton
        symbol="ellipsis"
        size={20}
        color={colors.textSecondary}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={() => onOpenMenu(track)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.lg,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
  rank: {
    width: 20,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '500',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs / 2,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.accent,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  plays: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
