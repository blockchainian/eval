import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { EventRow } from '@/components/library/event-row';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import type { ArtistContentEntry } from '@/features/artist/artist-tab-section';
import { showClipPreview } from '@/features/artist/clip-preview';
import { PopularTrackRow } from '@/features/artist/popular-track-row';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistClip, ArtistMerchItem, PlaybackState } from '@/types/music';

export interface ArtistContentRowProps {
  entry: ArtistContentEntry;
  playback: PlaybackState;
}

export function ArtistContentRow({ entry, playback }: ArtistContentRowProps) {
  switch (entry.kind) {
    case 'track':
      return <PopularTrackRow track={entry.content} playback={playback} />;
    case 'clip':
      return <ClipRow clip={entry.content} />;
    case 'event':
      return (
        <View style={styles.eventRow}>
          <EventRow event={entry.content} />
        </View>
      );
    case 'merch':
      return <MerchRow merchItem={entry.content} />;
  }
}

function ClipRow({ clip }: { clip: ArtistClip }) {
  return (
    <HapticPressable
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={() => showClipPreview(clip)}
      style={styles.row}
    >
      <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.artwork} contentFit="cover" />

      <View style={styles.details}>
        <Text style={styles.title}>{clip.title}</Text>
        <Text style={styles.subtitle}>{clip.durationLabel}</Text>
      </View>
    </HapticPressable>
  );
}

function MerchRow({ merchItem }: { merchItem: ArtistMerchItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[merchItem.imageKey]} style={styles.artwork} contentFit="cover" />

      <View style={styles.details}>
        <Text style={styles.title}>{merchItem.title}</Text>
        <Text style={styles.subtitle}>{merchItem.priceDisplay}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  eventRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
