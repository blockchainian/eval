import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, spacing, typography } from '@/theme';

export interface MediaRowProps {
  leading: ReactNode;
  title: string;
  titleAccessory?: ReactNode;
  subtitle: string;
  trailing?: ReactNode;
}

/** List row with leading artwork, two lines of text and trailing controls. */
export function MediaRow({
  leading,
  title,
  titleAccessory,
  subtitle,
  trailing,
}: MediaRowProps) {
  return (
    <View style={styles.row}>
      {leading}

      <View style={styles.texts}>
        <View style={styles.titleLine}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {titleAccessory}
        </View>
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      </View>

      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.rowArtworkSize,
    gap: spacing.md,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
