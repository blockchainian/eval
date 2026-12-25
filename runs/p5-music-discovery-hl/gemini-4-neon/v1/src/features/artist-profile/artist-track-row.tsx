import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerLightHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

interface ArtistTrackRowProps {
  track: ArtistPopularTrack;
  isActiveTrack: boolean;
  onPressTrack: (track: ArtistPopularTrack) => void;
  onPressOverflow: (track: ArtistPopularTrack) => void;
}

export function ArtistTrackRow({
  track,
  isActiveTrack,
  onPressTrack,
  onPressOverflow,
}: ArtistTrackRowProps) {
  function handleTrackPress() {
    triggerLightHaptic();
    onPressTrack(track);
  }

  return (
    <View style={styles.rowContainer}>
      <Pressable
        testID={`artist-track-row-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${track.rank}. ${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActiveTrack }}
        onPress={handleTrackPress}
        style={({ pressed }) => [
          styles.trackPressable,
          pressed && styles.rowPressed,
        ]}
      >
        <Text style={[styles.rank, isActiveTrack && styles.activeText]}>
          {track.rank}
        </Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
          accessible={false}
        />

        <View style={styles.metaColumn}>
          <Text
            style={[styles.title, isActiveTrack && styles.activeText]}
            numberOfLines={1}
          >
            {track.title}
          </Text>

          <View style={styles.subtitleRow}>
            {track.hasVideo ? (
              <>
                <SymbolView
                  name="play.rectangle"
                  tintColor={colors.textSecondary}
                  size={13}
                />
                <Text style={styles.subtitleText} numberOfLines={1}>
                  {`Video • ${track.playCountDisplay}`}
                </Text>
              </>
            ) : (
              <Text style={styles.subtitleText} numberOfLines={1}>
                {track.playCountDisplay}
              </Text>
            )}
          </View>
        </View>
      </Pressable>

      <Pressable
        testID={`artist-track-overflow-${track.id}`}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
        onPress={() => onPressOverflow(track)}
        style={({ pressed }) => [
          styles.overflowButton,
          pressed && styles.rowPressed,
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
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
  },
  trackPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowPressed: {
    opacity: 0.7,
  },
  rank: {
    width: 22,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    marginLeft: spacing.sm,
    backgroundColor: colors.surface,
  },
  metaColumn: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.xs,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  activeText: {
    color: colors.accent,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  subtitleText: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  overflowButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
