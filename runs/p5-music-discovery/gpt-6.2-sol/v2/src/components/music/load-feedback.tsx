import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

export function LoadFeedback({ message, retry }: { message?: string; retry?: () => void }) {
  return (
    <View style={styles.feedback}>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
        : <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} />}
      {retry && (
        <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  feedback: { padding: 24, alignItems: 'center', gap: 4 },
  message: { color: colors.textSecondary, fontSize: 15, textAlign: 'center' },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  retryLabel: { color: colors.textPrimary, fontWeight: '700' },
});
