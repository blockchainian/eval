import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { ArtistClip } from '@/types/music';

interface ArtistClipsSectionProps {
  clips: ArtistClip[];
}

export function ArtistClipsSection({ clips }: ArtistClipsSectionProps) {
  return (
    <View style={styles.clipList}>
      {clips.map((clip) => (
        <View key={clip.id} accessible style={styles.clipRow}>
          <Image
            source={IMAGE_ASSETS[clip.imageKey]}
            contentFit="cover"
            style={styles.clipImage}
          />

          <View style={styles.clipText}>
            <Text numberOfLines={2} style={styles.title}>
              {clip.title}
            </Text>
            <Text style={styles.duration}>{clip.durationLabel}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  clipList: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  clipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  clipImage: {
    width: 72,
    height: 96,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  clipText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  duration: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
