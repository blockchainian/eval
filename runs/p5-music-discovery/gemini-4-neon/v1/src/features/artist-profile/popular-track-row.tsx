import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerImpactHaptic, triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActivePlaying: boolean;
  onPressTrack: (track: ArtistPopularTrack) => void;
  onPressOverflow: (track: ArtistPopularTrack) => void;
}

export function PopularTrackRow({
  track,
  isActivePlaying,
  onPressTrack,
  onPressOverflow,
}: PopularTrackRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID={`popular-track-row-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActivePlaying }}
        onPress={() => {
          triggerImpactHaptic();
          onPressTrack(track);
        }}
        style={({ pressed }) => [styles.mainArea, pressed && styles.pressed]}
      >
        <Text
          style={[styles.rank, isActivePlaying && styles.activeText]}
          numberOfLines={1}
        >
          {track.rank}
        </Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
          transition={120}
        />

        <View style={styles.textColumn}>
          <Text
            testID={`popular-track-title-${track.id}`}
            style={[styles.title, isActivePlaying && styles.activeText]}
            numberOfLines={1}
          >
            {track.title}
          </Text>
          <View style={styles.metaRow}>
            {track.hasVideo ? (
              <View style={styles.videoBadge}>
                <SymbolView
                  name="play.rectangle.fill"
                  tintColor={colors.textSecondary}
                  size={12}
                />
                <Text style={styles.metaText}>Video • </Text>
              </View>
            ) : null}
            <Text style={styles.playCount} numberOfLines={1}>
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </Pressable>

      <Pressable
        testID={`popular-track-overflow-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
        hitSlop={10}
        onPress={() => {
          triggerSelectionHaptic();
          onPressOverflow(track);
        }}
        style={({ pressed }) => [
          styles.overflowButton,
          pressed && styles.pressed,
        ]}
      >
        <SymbolView
          name="ellipsis"
          tintColor={colors.textSecondary}
          size={18}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 64,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  mainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rank: {
    width: 20,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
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
  textColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  activeText: {
    color: colors.accent,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  videoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  playCount: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  overflowButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
