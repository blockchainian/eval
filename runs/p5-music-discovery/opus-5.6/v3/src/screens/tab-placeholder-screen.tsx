import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/theme';

export function TabPlaceholderScreen({ title }: { title: string }) {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  title: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
});
