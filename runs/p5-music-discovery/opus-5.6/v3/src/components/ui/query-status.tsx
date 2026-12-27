import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export function QueryLoadingIndicator({ label }: { label: string }) {
  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.accent} accessibilityLabel={label} />
    </View>
  );
}

export interface QueryErrorMessageProps {
  title: string;
  onRetry: () => void;
}

export function QueryErrorMessage({ title, onRetry }: QueryErrorMessageProps) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="alert" style={styles.title}>
        {title}
      </Text>

      <HapticPressable onPress={onRetry} style={styles.retryButton}>
        <Text style={styles.retryLabel}>Try again</Text>
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xxl,
    paddingVertical: 64,
  },
  title: {
    ...typography.tileTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  retryLabel: {
    ...typography.bodyStrong,
    color: colors.textPrimary,
  },
});
