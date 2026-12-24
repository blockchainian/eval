import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/music-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistMerchItem, ArtistPopularTrack } from '@/types/music';

interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isPlaying: boolean;
  playbackPending: boolean;
  savePending: boolean;
  onPlay: () => void;
  onMenu: () => void;
}

export function PopularTrackRow({ track, isPlaying, playbackPending, savePending, onPlay, onMenu }: PopularTrackRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={track.title}
        accessibilityHint={`${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isPlaying, disabled: playbackPending }}
        disabled={playbackPending}
        onPress={onPlay}
        style={({ pressed }) => [styles.trackTarget, pressed && styles.pressed]}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.cover} />
        <View style={styles.details}>
          <Text style={[styles.title, isPlaying && styles.playingTitle]}>{track.title}</Text>
          <View style={styles.playCount}>
            {track.hasVideo && <SymbolView name="video" tintColor={colors.textSecondary} size={12} />}
            <Text style={styles.subtitle}>
              {track.hasVideo ? `Video • ${track.playCountDisplay}` : track.playCountDisplay}
            </Text>
          </View>
        </View>
      </Pressable>
      <IconButton
        name="ellipsis"
        label={`More options for ${track.title}`}
        disabled={savePending}
        onPress={onMenu}
      />
    </View>
  );
}

export function ClipRow({ clip, onPreview }: { clip: ArtistClip; onPreview: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={clip.title}
      accessibilityHint={clip.durationLabel}
      onPress={onPreview}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title}>{clip.title}</Text>
        <Text style={styles.subtitle}>{clip.durationLabel}</Text>
      </View>
    </Pressable>
  );
}

export function MerchRow({ merch }: { merch: ArtistMerchItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[merch.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title}>{merch.title}</Text>
        <Text style={styles.subtitle}>{merch.priceDisplay}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackTarget: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  rank: {
    minWidth: 14,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: 15,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 3,
    borderCurve: 'continuous',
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
  playCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.74,
  },
});
