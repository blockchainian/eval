import { ActivityIndicator, StyleSheet } from 'react-native';
import { colors, spacing } from '@/theme';

export function LoadingIndicator() {
  return (
    <ActivityIndicator
      accessibilityLabel="Loading"
      color={colors.textSecondary}
      style={styles.indicator}
    />
  );
}

const styles = StyleSheet.create({
  indicator: {
    paddingVertical: spacing.xxl * 2,
  },
});
