import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { showClipPreview } from '@/features/artist-profile/show-clip-preview';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistClip } from '@/types/music';

export function ClipRow({ clip }: { clip: ArtistClip }) {
  return (
    <HapticPressable
      testID={`clip-${clip.id}`}
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={() => showClipPreview(clip)}
      style={styles.row}
    >
      <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.thumbnail} contentFit="cover" />

      <View style={styles.details}>
        <Text numberOfLines={2} style={styles.title}>
          {clip.title}
        </Text>
        <Text style={styles.duration}>{clip.durationLabel}</Text>
      </View>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  thumbnail: {
    width: 48,
    height: 60,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  duration: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
