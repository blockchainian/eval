import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Control } from '@/components/ui/controls';
import { colors } from '@/theme';

export function FeedState({ loading, message, retry }: { loading?: boolean; message?: string; retry?: () => void }) {
  return (
    <View style={styles.container}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} /> : (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
          {retry && <Control onPress={retry} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Control>}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 32, alignItems: 'center' },
  message: { color: colors.textSecondary, fontSize: 16, textAlign: 'center' },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  retryText: { color: colors.textPrimary, fontWeight: '700' },
});
