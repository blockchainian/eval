import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistClip } from '@/types/music';

export function ClipRow({ clip }: { clip: ArtistClip }) {
  return (
    <View accessible style={styles.row}>
      <Image
        source={IMAGE_ASSETS[clip.imageKey]}
        contentFit="cover"
        style={styles.artwork}
      />
      <View style={styles.titles}>
        <Text numberOfLines={2} style={styles.title}>
          {clip.title}
        </Text>
        <Text style={styles.duration}>{clip.durationLabel}</Text>
      </View>
    </View>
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
  artwork: {
    width: 60,
    height: 80,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  titles: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  duration: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
