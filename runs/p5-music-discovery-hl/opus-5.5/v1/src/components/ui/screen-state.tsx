import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export type ScreenStateProps =
  | { kind: 'loading'; accessibilityLabel: string }
  | {
      kind: 'message';
      title: string;
      message?: string;
      actionLabel?: string;
      onAction?: () => void;
      testID?: string;
    };

/**
 * Centered loading spinner or message block used for empty, no-result and error states.
 */
export function ScreenState(props: ScreenStateProps) {
  if (props.kind === 'loading') {
    return (
      <View style={styles.container} accessibilityLabel={props.accessibilityLabel}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container} testID={props.testID}>
      <Text accessibilityRole="header" style={styles.title}>
        {props.title}
      </Text>
      {props.message ? <Text style={styles.message}>{props.message}</Text> : null}
      {props.actionLabel && props.onAction ? (
        <HapticPressable
          accessibilityRole="button"
          accessibilityLabel={props.actionLabel}
          onPress={props.onAction}
          style={styles.action}
        >
          <Text style={styles.actionLabel}>{props.actionLabel}</Text>
        </HapticPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    paddingVertical: 64,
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
  action: {
    marginTop: spacing.md,
    minHeight: 44,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    ...typography.bodyStrong,
    color: colors.textOnAccent,
  },
});
