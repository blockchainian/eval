import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/theme';

export function TabPlaceholder({ title }: { title: string }) {
  return (
    <SafeAreaView style={{ flex: 1, padding: spacing.lg, backgroundColor: colors.background }}>
      <Text accessibilityRole="header" style={[typography.screenTitle, { color: colors.textPrimary }]}>
        {title}
      </Text>
    </SafeAreaView>
  );
}
