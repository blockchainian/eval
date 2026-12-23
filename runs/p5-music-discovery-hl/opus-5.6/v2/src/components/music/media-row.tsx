import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, spacing, typography } from '@/theme';

interface MediaRowProps {
  artwork: ReactNode;
  title: string;
  subtitle: string;
  /** Controls shown at the trailing edge. */
  children?: ReactNode;
}

/** Artwork with a title, a subtitle and optional trailing controls. */
export function MediaRow({ artwork, title, subtitle, children }: MediaRowProps) {
  return (
    <View style={styles.row}>
      {artwork}

      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      </View>

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.mediaSize,
  },
  text: {
    flex: 1,
    gap: 1,
    paddingLeft: spacing.md,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
