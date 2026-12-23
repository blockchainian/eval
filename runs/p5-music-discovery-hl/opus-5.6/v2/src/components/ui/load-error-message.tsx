import { StyleSheet, View } from 'react-native';
import { PillButton } from '@/components/ui/pill-button';
import { StatusMessage } from '@/components/ui/status-message';
import { spacing } from '@/theme';

interface LoadErrorMessageProps {
  error: Error;
  onRetry: () => void;
}

export function LoadErrorMessage({ error, onRetry }: LoadErrorMessageProps) {
  return (
    <StatusMessage title="Something went wrong" description={error.message}>
      <View style={styles.retryAction}>
        <PillButton label="Try again" onPress={onRetry} />
      </View>
    </StatusMessage>
  );
}

const styles = StyleSheet.create({
  retryAction: {
    paddingTop: spacing.sm,
  },
});
