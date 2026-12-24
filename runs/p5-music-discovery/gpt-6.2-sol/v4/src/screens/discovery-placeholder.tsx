import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/theme';

export function DiscoveryPlaceholder({ title }: { title: string }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  title: { ...typography.screenTitle, color: colors.textPrimary },
});
