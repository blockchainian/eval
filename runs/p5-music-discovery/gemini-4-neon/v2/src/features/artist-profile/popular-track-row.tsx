import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { OverflowMenuButton } from '@/components/ui/overflow-menu-button';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActivelyPlaying: boolean;
  onPressTrack: (track: ArtistPopularTrack) => void;
  onPressOverflow: (track: ArtistPopularTrack) => void;
}

export function PopularTrackRow({
  track,
  isActivelyPlaying,
  onPressTrack,
  onPressOverflow,
}: PopularTrackRowProps) {
  const handlePress = () => {
    triggerSelectionHaptic();
    onPressTrack(track);
  };

  return (
    <View style={styles.row}>
      <Pressable
        testID={`popular-track-row-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays${isActivelyPlaying ? ', playing' : ''}`}
        accessibilityState={{ selected: isActivelyPlaying }}
        onPress={handlePress}
        style={({ pressed }) => [styles.mainPressable, pressed && styles.pressed]}
      >
        <Text
          style={[styles.rank, isActivelyPlaying && styles.activeText]}
          numberOfLines={1}
        >
          {track.rank}
        </Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
        />

        <View style={styles.textBlock}>
          <Text
            testID={`popular-track-title-${track.id}`}
            style={[styles.title, isActivelyPlaying && styles.activeText]}
            numberOfLines={1}
          >
            {track.title}
          </Text>

          <View style={styles.metaRow}>
            {track.hasVideo ? (
              <View style={styles.videoPrefix}>
                <SymbolView
                  name="play.rectangle.fill"
                  size={13}
                  tintColor={colors.textMuted}
                />
                <Text style={styles.playCount}>Video • </Text>
              </View>
            ) : null}

            <Text style={styles.playCount} numberOfLines={1}>
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </Pressable>

      <OverflowMenuButton
        testID={`popular-track-menu-${track.id}`}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={() => onPressOverflow(track)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  mainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.72,
  },
  rank: {
    width: 24,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '500',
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
  textBlock: {
    flex: 1,
    gap: 3,
  },
  title: {
    ...typography.trackTitle,
    color: colors.textPrimary,
  },
  activeText: {
    color: colors.accent,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  videoPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  playCount: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
