import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/theme';

export function PlaceholderScreen({ title }: { title: string }) {
  const { top: safeAreaTop } = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: safeAreaTop + spacing.lg }]}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
  },
  title: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
});
