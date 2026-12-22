import { StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '@/theme';

export function PopularHeading() {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      Popular
    </Text>
  );
}

const styles = StyleSheet.create({
  heading: {
    ...typography.sectionTitle,
    lineHeight: 24,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
});
