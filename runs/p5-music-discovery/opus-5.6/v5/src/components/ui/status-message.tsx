import { StyleSheet, Text, View } from 'react-native';
import { PillButton } from '@/components/ui/pill-button';
import { colors, spacing, typography } from '@/theme';

export interface StatusMessageProps {
  title: string;
  description?: string;
  onRetry?: () => void;
}

/** Centered message for the empty and error states of a screen. */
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
      {onRetry ? (
        <PillButton label="Try again" variant="outlined" onPress={onRetry} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
    paddingVertical: 64,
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
