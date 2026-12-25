import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface PopularTrackRowProps {
  track: ArtistProfileResponse['popularTracks'][number];
  isPlaying: boolean;
  onPress: () => void;
  onOpenMenu: () => void;
}

export function PopularTrackRow({ track, isPlaying, onPress, onOpenMenu }: PopularTrackRowProps) {
  const videoPrefix = track.hasVideo ? 'Video • ' : '';

  return (
    <View style={styles.row}>
      <HapticPressable
        haptic
        accessibilityLabel={`${track.rank}, ${track.title}, ${videoPrefix}${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isPlaying }}
        onPress={onPress}
        style={styles.track}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} contentFit="cover" style={styles.cover} />

        <View style={styles.details}>
          <Text numberOfLines={1} style={[styles.title, isPlaying && styles.playingTitle]}>
            {track.title}
          </Text>

          <View style={styles.playCountLine}>
            {track.hasVideo && (
              <SymbolView name="play.rectangle" tintColor={colors.textSecondary} size={14} />
            )}
            <Text style={styles.playCount}>
              {videoPrefix}
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </HapticPressable>

      <HapticPressable
        accessibilityLabel={`More options for ${track.title}`}
        onPress={onOpenMenu}
        style={styles.menuButton}
      >
        <SymbolView name="ellipsis" tintColor={colors.textSecondary} size={20} />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: 16,
    paddingRight: 8,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
  },
  rank: {
    minWidth: 18,
    color: colors.textPrimary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
  },
  details: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  playingTitle: {
    color: colors.accent,
  },
  playCountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  playCount: {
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
