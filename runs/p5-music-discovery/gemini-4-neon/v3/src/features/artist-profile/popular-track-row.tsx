import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActiveTrack: boolean;
  isPlayingTrack: boolean;
  onPressTrack: (track: ArtistPopularTrack) => void;
  onPressTrackMenu: (track: ArtistPopularTrack) => void;
}

export function PopularTrackRow({
  track,
  isActiveTrack,
  isPlayingTrack,
  onPressTrack,
  onPressTrackMenu,
}: PopularTrackRowProps) {
  const handlePressTrack = () => {
    triggerSelectionHaptic();
    onPressTrack(track);
  };

  const handlePressTrackMenu = () => {
    triggerSelectionHaptic();
    onPressTrackMenu(track);
  };

  return (
    <View style={styles.row}>
      <Pressable
        testID={`popular-track-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActiveTrack }}
        onPress={handlePressTrack}
        style={({ pressed }) => [
          styles.trackPressable,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[styles.rank, isPlayingTrack && styles.activeAccent]}
          numberOfLines={1}
        >
          {track.rank}
        </Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
          accessible={false}
        />

        <View style={styles.trackMeta}>
          <Text
            style={[styles.title, isPlayingTrack && styles.activeAccent]}
            numberOfLines={1}
          >
            {track.title}
          </Text>

          <View style={styles.playCountRow}>
            {track.hasVideo ? (
              <SymbolView
                name="video.fill"
                size={12}
                tintColor={colors.textSecondary}
              />
            ) : null}

            <Text style={styles.playCount} numberOfLines={1}>
              {track.hasVideo
                ? `Video • ${track.playCountDisplay}`
                : track.playCountDisplay}
            </Text>
          </View>
        </View>
      </Pressable>

      <Pressable
        testID={`track-menu-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        onPress={handlePressTrackMenu}
        style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}
      >
        <SymbolView
          name="ellipsis"
          size={18}
          tintColor={colors.textSecondary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  trackPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rank: {
    width: 24,
    textAlign: 'center',
    ...typography.body,
    fontSize: 14,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  trackMeta: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    fontSize: 15,
    color: colors.textPrimary,
  },
  activeAccent: {
    color: colors.accent,
  },
  playCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  playCount: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  menuButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
