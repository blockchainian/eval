import { StyleSheet, Text, View } from 'react-native';
import { PillButton } from '@/components/ui/pill-button';
import { colors, spacing, typography } from '@/theme';

export interface StatusMessageProps {
  title: string;
  description?: string;
  onRetry?: () => void;
}

/** Centered message for empty and error states. */
export function StatusMessage({
  title,
  description,
  onRetry,
}: StatusMessageProps) {
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>

      {description ? (
        <Text style={styles.description}>{description}</Text>
      ) : null}

      {onRetry ? <PillButton label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
    paddingVertical: 72,
  },
  title: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  description: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
