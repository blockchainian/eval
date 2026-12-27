import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/theme';

export default function PlaceholderScreen({ title }: { title: string }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg }}>
      <Text accessibilityRole="header" style={[typography.screenTitle, { color: colors.textPrimary }]}>
        {title}
      </Text>
    </SafeAreaView>
  );
}
