import { ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '@/theme';

export function LoadingIndicator() {
  return (
    <ActivityIndicator
      accessibilityLabel="Loading"
      color={colors.accent}
      style={styles.indicator}
    />
  );
}

const styles = StyleSheet.create({
  indicator: {
    paddingVertical: 72,
  },
});
