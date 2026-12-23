import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';
import { TouchButton } from './touch-button';

export function LoadStatus({ message, retry }: { message?: string; retry?: () => void }) {
  if (!message) {
    return <ActivityIndicator accessibilityLabel="Loading" color={colors.textSecondary} style={styles.status} />;
  }

  return (
    <View style={styles.status}>
      <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
      {retry && (
        <TouchButton onPress={retry} style={styles.retry}>
          <Text style={styles.retryLabel}>Try again</Text>
        </TouchButton>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  status: { margin: 24, alignItems: 'center' },
  message: { color: colors.textSecondary, fontSize: 15, textAlign: 'center' },
  retry: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  retryLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
});
