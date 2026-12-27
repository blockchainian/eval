import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PillButton } from '@/components/ui/pill-button';
import { colors, spacing, typography } from '@/theme';

export function LoadingStatus() {
  return (
    <View style={styles.container}>
      <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} />
    </View>
  );
}

export interface EmptyStatusProps {
  title: string;
  message: string;
}

export function EmptyStatus({ title, message }: EmptyStatusProps) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

export interface ErrorStatusProps {
  title: string;
  onRetry: () => void;
}

export function ErrorStatus({ title, onRetry }: ErrorStatusProps) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.container}>
      <Text accessibilityRole="alert" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.message}>Check your connection and try again.</Text>
      <PillButton label="Try again" onPress={onRetry} />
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
    ...typography.tileTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
