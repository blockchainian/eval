import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Tappable } from '@/components/ui/tappable';
import { colors, radius, spacing, typography } from '@/theme';

export type StatusViewProps =
  | { kind: 'loading'; label: string }
  | { kind: 'message'; title: string; message?: string; onRetry?: () => void };

/**
 * Centered loading, empty or error state shared by every screen.
 */
export function StatusView(props: StatusViewProps) {
  if (props.kind === 'loading') {
    return (
      <View style={styles.container} accessibilityLabel={props.label}>
        <ActivityIndicator color={colors.textSecondary} />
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
        <Tappable
          accessibilityRole="button"
          onPress={props.onRetry}
          style={styles.retry}
        >
          <Text style={styles.retryLabel}>Try again</Text>
        </Tappable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl * 2,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 20,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retry: {
    marginTop: spacing.md,
    minHeight: 44,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    ...typography.button,
    color: colors.textOnAccent,
  },
});
