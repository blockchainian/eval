import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '@/theme';

export interface MediaRowProps {
  leading: ReactNode;
  title: string;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  titleColor?: string;
  accessibilityLabel?: string;
  testID?: string;
}

/** 64 pt list row: artwork, title over muted subtitle, trailing actions. */
export function MediaRow({
  leading,
  title,
  subtitle,
  trailing,
  titleColor = colors.textPrimary,
  accessibilityLabel,
  testID,
}: MediaRowProps) {
  return (
    <View style={styles.row} testID={testID}>
      {leading}
      <View
        style={styles.text}
        accessible
        accessibilityLabel={accessibilityLabel}
      >
        <Text style={[styles.title, { color: titleColor }]} numberOfLines={1}>
          {title}
        </Text>
        {typeof subtitle === 'string' ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

export const mediaRowStyles = StyleSheet.create({
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
  },
  subtitle: mediaRowStyles.subtitle,
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
  },
});
