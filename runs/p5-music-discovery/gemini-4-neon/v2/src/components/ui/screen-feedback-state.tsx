import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

export interface ScreenFeedbackStateProps {
  title: string;
  message: string;
  actionLabel?: string;
  onActionPress?: () => void;
  testID?: string;
}

export function ScreenFeedbackState({
  title,
  message,
  actionLabel,
  onActionPress,
  testID,
}: ScreenFeedbackStateProps) {
  return (
    <View testID={testID} style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>

      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onActionPress}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && styles.retryButtonPressed,
          ]}
        >
          <Text style={styles.retryLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: 48,
    gap: spacing.sm,
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...typography.caption,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: spacing.md,
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonPressed: {
    opacity: 0.8,
  },
  retryLabel: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textOnLight,
  },
});
