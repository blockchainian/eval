import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '@/theme';

export interface SearchStatusMessageProps {
  message: string;
  isLoading?: boolean;
}

export function SearchStatusMessage({
  message,
  isLoading = false,
}: SearchStatusMessageProps) {
  return (
    <View style={styles.container}>
      {isLoading ? (
        <ActivityIndicator
          accessibilityLabel={message}
          color={colors.textPrimary}
        />
      ) : (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: 64,
  },
  message: {
    ...typography.rowTitle,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
