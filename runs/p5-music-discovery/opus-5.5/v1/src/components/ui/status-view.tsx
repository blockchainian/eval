import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, MIN_TOUCH_TARGET, radius, spacing, typography } from '@/theme';

export type StatusViewProps =
  | { kind: 'loading'; label: string }
  | {
      kind: 'message';
      title: string;
      message?: string;
      retryLabel?: string;
      onRetry?: () => void;
    };

/** Centered loading, empty or error state. */
export function StatusView(props: StatusViewProps) {
  if (props.kind === 'loading') {
    return (
      <View style={styles.container} accessibilityLabel={props.label}>
        <ActivityIndicator color={colors.textPrimary} accessibilityLabel={props.label} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {props.title}
      </Text>
      {props.message ? <Text style={styles.message}>{props.message}</Text> : null}
      {props.onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.retryLabel ?? 'Try again'}
          onPress={props.onRetry}
          style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
        >
          <Text style={styles.retryLabel}>{props.retryLabel ?? 'Try again'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: 48,
    gap: spacing.sm,
  },
  title: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retry: {
    marginTop: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryPressed: {
    opacity: 0.75,
  },
  retryLabel: {
    ...typography.label,
    color: colors.textInverse,
  },
});
