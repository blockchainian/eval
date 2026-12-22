import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistClip } from '@/types/music';

export interface ClipRowProps {
  clip: ArtistClip;
  onPress: () => void;
}

export function ClipRow({ clip, onPress }: ClipRowProps) {
  return (
    <FeedbackPressable
      testID={`clip-${clip.id}`}
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={onPress}
      style={styles.row}
    >
      <Image
        accessible={false}
        source={IMAGE_ASSETS[clip.imageKey]}
        contentFit="cover"
        style={styles.thumbnail}
      />

      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.title}>
          {clip.title}
        </Text>
        <Text style={styles.duration}>{clip.durationLabel}</Text>
      </View>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  thumbnail: {
    width: 48,
    height: 64,
    borderRadius: radius.xs,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  duration: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
