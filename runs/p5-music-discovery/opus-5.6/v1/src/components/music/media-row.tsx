import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface MediaRowProps {
  imageKey: AssetKey;
  title: string;
  subtitle: string;
  trailingActions?: ReactNode;
}

export function MediaRow({
  imageKey,
  title,
  subtitle,
  trailingActions,
}: MediaRowProps) {
  return (
    <View style={styles.row}>
      <Image
        source={IMAGE_ASSETS[imageKey]}
        style={styles.cover}
        contentFit="cover"
      />

      <View accessible style={styles.labels}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      </View>

      {trailingActions ? (
        <View style={styles.trailingActions}>{trailingActions}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: layout.screenGutter,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  labels: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  trailingActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
